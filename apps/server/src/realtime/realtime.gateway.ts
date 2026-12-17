import { HttpException, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { DatabaseService } from '../database/database.service';
import { AuthCookies } from '../modules/auth/auth-cookies';
import { AuthTokens, type Principal } from '../modules/auth/auth-tokens';
import { SessionService } from '../modules/auth/session.service';
import { requireProjectAccess } from '../modules/projects/project-access';
import {
  parseSubscription,
  type DatabaseSignal,
  type ProjectChange,
  type Subscription,
} from './realtime-events';

type Reply =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'INVALID_REQUEST'
        | 'FORBIDDEN'
        | 'SESSION_REQUIRED'
        | 'RATE_LIMITED'
        | 'UNAVAILABLE';
    };
interface Inbound {
  'project:subscribe': (
    selection: unknown,
    reply: (result: Reply) => void,
  ) => void;
}
interface Outbound {
  'project:changed': (event: ProjectChange) => void;
  'project:revoked': (event: { projectId: string }) => void;
  'notifications:changed': () => void;
  'realtime:sync': () => void;
}
interface Data {
  principal: Principal & { expiresAt: number };
  subscription?: Subscription;
  selectionVersion: number;
  windowStartedAt: number;
  selectionCount: number;
}

type RealtimeSocket = Socket<Inbound, Outbound, Record<string, never>, Data>;
type SocketServer = Server<Inbound, Outbound, Record<string, never>, Data>;

const projectRoom = (id: string) => 'project:' + id;
const userRoom = (id: string) => 'user:' + id;

@WebSocketGateway({
  path: '/realtime/socket',
  addTrailingSlash: false,
  transports: ['websocket'],
  maxHttpBufferSize: 2048,
  perMessageDeflate: false,
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection<RealtimeSocket>
{
  private server?: SocketServer;
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly counts = new Map<string, number>();

  constructor(
    private readonly database: DatabaseService,
    private readonly cookies: AuthCookies,
    private readonly tokens: AuthTokens,
    private readonly sessions: SessionService,
  ) {}

  afterInit(server: SocketServer) {
    this.server = server;
    server.use((socket, next) => {
      const token = this.cookies.read(socket.request, 'access');
      const principal = token ? this.tokens.readAccess(token) : null;
      if (!principal) {
        next(new Error('SESSION_REQUIRED'));
        return;
      }

      void this.sessions
        .active(principal)
        .then((active) => {
          if (!active || socket.conn.readyState !== 'open') {
            next(new Error('SESSION_REQUIRED'));
            return;
          }
          const count = this.counts.get(principal.userId) ?? 0;
          if (count >= 16) {
            next(new Error('CONNECTION_LIMIT'));
            return;
          }
          this.counts.set(principal.userId, count + 1);
          socket.data.principal = principal;
          socket.conn.once('close', () => {
            const remaining = (this.counts.get(principal.userId) ?? 1) - 1;
            if (remaining > 0) this.counts.set(principal.userId, remaining);
            else this.counts.delete(principal.userId);
          });
          next();
        })
        .catch(() => {
          next(new Error('UNAVAILABLE'));
        });
    });
  }

  async handleConnection(socket: RealtimeSocket) {
    socket.data.selectionVersion = 0;
    socket.data.windowStartedAt = Date.now();
    socket.data.selectionCount = 0;
    const timer = setTimeout(
      () => {
        socket.disconnect(true);
      },
      Math.max(0, socket.data.principal.expiresAt - Date.now()),
    );
    timer.unref();
    socket.once('disconnect', () => {
      clearTimeout(timer);
    });
    await socket.join(userRoom(socket.data.principal.userId));
  }

  @SubscribeMessage('project:subscribe')
  async subscribe(
    @ConnectedSocket() socket: RealtimeSocket,
    @MessageBody() body: unknown,
  ): Promise<Reply> {
    if (Date.now() - socket.data.windowStartedAt >= 10_000) {
      socket.data.windowStartedAt = Date.now();
      socket.data.selectionCount = 0;
    }
    if (++socket.data.selectionCount > 25)
      return { ok: false, code: 'RATE_LIMITED' };
    const selection = parseSubscription(body);
    if (body !== null && !selection)
      return { ok: false, code: 'INVALID_REQUEST' };

    const version = ++socket.data.selectionVersion;
    await this.leave(socket);
    if (!selection) return { ok: true };
    try {
      if (!(await this.active(socket))) {
        socket.disconnect(true);
        return { ok: false, code: 'SESSION_REQUIRED' };
      }
      if (!(await this.canRead(socket, selection)))
        return { ok: false, code: 'FORBIDDEN' };
      if (!socket.connected || socket.data.selectionVersion !== version)
        return { ok: true };
      socket.data.subscription = selection;
      await socket.join(projectRoom(selection.projectId));
      return { ok: true };
    } catch {
      return { ok: false, code: 'UNAVAILABLE' };
    }
  }

  async publish(signal: DatabaseSignal) {
    const server = this.server;
    if (!server) return;
    switch (signal.scope) {
      case 'session':
        for (const socket of this.room(userRoom(signal.userId))) {
          if (socket.data.principal.familyId === signal.familyId)
            socket.disconnect(true);
        }
        return;
      case 'notification':
        await this.forSockets(
          this.room(userRoom(signal.userId)),
          async (socket) => {
            if (await this.active(socket)) socket.emit('notifications:changed');
            else socket.disconnect(true);
          },
        );
        return;
      case 'project':
        await this.forSockets(
          this.room(projectRoom(signal.change.projectId)),
          (socket) => this.projectEvent(socket, signal.change),
        );
        return;
      case 'project-access':
        await this.forSockets(
          this.room(projectRoom(signal.projectId)),
          (socket) =>
            this.projectEvent(socket, {
              kind: 'project.changed',
              projectId: signal.projectId,
            }),
        );

        return;
      case 'team-access':
        await this.forSockets(
          [...server.sockets.sockets.values()].filter(
            ({ data }) => data.subscription?.teamId === signal.teamId,
          ),
          (socket) => {
            const projectId = socket.data.subscription?.projectId;
            return projectId
              ? this.projectEvent(socket, {
                  kind: 'project.changed',
                  projectId,
                })
              : Promise.resolve();
          },
        );
    }
  }

  async resync() {
    await this.forSockets(
      [...(this.server?.sockets.sockets.values() ?? [])],
      async (socket) => {
        if (!(await this.active(socket))) {
          socket.disconnect(true);
          return;
        }
        if (socket.data.subscription) await this.projectEvent(socket);
        if (socket.connected) socket.emit('realtime:sync');
      },
    );
  }

  private room(name: string): RealtimeSocket[] {
    const namespace = this.server?.sockets;
    if (!namespace) return [];
    const sockets: RealtimeSocket[] = [];
    for (const id of namespace.adapter.rooms.get(name) ?? []) {
      const socket = namespace.sockets.get(id);
      if (socket) sockets.push(socket);
    }
    return sockets;
  }

  private async forSockets(
    sockets: RealtimeSocket[],
    handle: (socket: RealtimeSocket) => Promise<void>,
  ) {
    const results = await Promise.allSettled(sockets.map(handle));
    if (results.some(({ status }) => status === 'rejected'))
      this.logger.warn(
        'Real-time delivery deferred because authorization could not be checked',
      );
  }

  private async projectEvent(socket: RealtimeSocket, change?: ProjectChange) {
    const subscription = socket.data.subscription;
    if (
      !subscription ||
      (change && subscription.projectId !== change.projectId)
    )
      return;
    if (!(await this.active(socket))) {
      socket.disconnect(true);
      return;
    }
    const allowed = await this.canRead(socket, subscription);
    if (!socket.connected || socket.data.subscription !== subscription) return;
    if (!allowed) {
      await this.leave(socket);
      socket.emit('project:revoked', { projectId: subscription.projectId });
    } else if (change) {
      socket.emit('project:changed', change);
    }
  }

  private async leave(socket: RealtimeSocket) {
    const previous = socket.data.subscription;
    socket.data.subscription = undefined;
    if (previous) await socket.leave(projectRoom(previous.projectId));
  }

  private active(socket: RealtimeSocket): Promise<boolean> {
    return socket.connected && socket.data.principal.expiresAt > Date.now()
      ? this.sessions.active(socket.data.principal)
      : Promise.resolve(false);
  }

  private async canRead(socket: RealtimeSocket, selection: Subscription) {
    try {
      await this.database.db.transaction(
        async (tx) => {
          await requireProjectAccess(
            tx,
            selection.teamId,
            selection.projectId,
            socket.data.principal.userId,
          );
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
      return true;
    } catch (failure) {
      if (failure instanceof HttpException && failure.getStatus() === 404)
        return false;
      throw failure;
    }
  }
}
