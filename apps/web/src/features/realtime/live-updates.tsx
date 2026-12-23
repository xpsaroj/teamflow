'use client';

import { useQueryClient } from '@tanstack/react-query';
import { invalidateWorkspace } from '../auth/queries';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { apiOrigin } from '../auth/endpoints';
import { io, type Socket } from 'socket.io-client';
import { z } from 'zod';
import { renewSession } from '../auth/auth-api';
import { notificationReadEvent } from '../notifications/contracts';

type Selection = { teamId: string; projectId: string };
type ProjectChange = { projectId: string; kind: string; taskId?: string };
const replySchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), code: z.string() }),
]);
type Reply = z.infer<typeof replySchema>;
interface ServerEvents {
  'project:changed': (event: ProjectChange) => void;
  'project:revoked': (event: { projectId: string }) => void;
  'notifications:changed': () => void;
  'realtime:sync': () => void;
}
interface ClientEvents {
  'project:subscribe': (
    selection: Selection | null,
    ack: (reply: Reply) => void,
  ) => void;
}
type LiveSocket = Socket<ServerEvents, ClientEvents>;

export const boardChangedEvent = 'teamflow:board-changed';
const projectPath =
  /^\/teams\/([0-9a-f-]{36})\/projects\/([0-9a-f-]{36})(?:\/|$)/i;

function readProject(path: string): Selection | null {
  const match = projectPath.exec(path);
  return match?.[1] && match[2]
    ? { teamId: match[1].toLowerCase(), projectId: match[2].toLowerCase() }
    : null;
}

function isEditing(path: string) {
  return /\/(?:new|edit|settings)$/.test(path);
}

export function LiveUpdates() {
  const client = useQueryClient();
  const pathname = usePathname();
  const updatePath = useRef<(path: string) => void>(null);
  const newestPath = useRef(pathname);
  useEffect(() => {
    newestPath.current = pathname;
    updatePath.current?.(pathname);
  }, [pathname]);

  useEffect(() => {
    let mounted = true;
    let attemptedRecovery = false;
    let subscribedProject: string | null | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscriptionVersion = 0;
    const socket: LiveSocket = io(apiOrigin || window.location.origin, {
      withCredentials: true,
      path: '/realtime/socket',
      addTrailingSlash: false,
      transports: ['websocket'],
      autoConnect: false,
      reconnectionDelayMax: 8_000,
    });

    function refresh() {
      if (timer) return;
      const path = newestPath.current;
      timer = setTimeout(() => {
        timer = undefined;
        if (mounted) invalidateWorkspace(client, '/api' + path);
      }, 120);
    }

    function refreshProject(projectId?: string) {
      const path = newestPath.current;
      const selection = readProject(path);
      if (
        !selection ||
        (projectId && projectId !== selection.projectId) ||
        isEditing(path)
      )
        return;
      if (path.endsWith('/board'))
        window.dispatchEvent(new Event(boardChangedEvent));
      else refresh();
    }

    function refreshInbox() {
      window.dispatchEvent(new Event(notificationReadEvent));
      invalidateWorkspace(client, '/api/notifications');
    }

    function subscribe(path: string) {
      if (!socket.connected) return;
      const selection = readProject(path);
      const key = selection?.projectId ?? null;
      if (key === subscribedProject) return;
      subscribedProject = key;
      const version = ++subscriptionVersion;
      void socket
        .timeout(5_000)
        .emitWithAck('project:subscribe', selection)
        .then((value: unknown) => {
          if (!mounted || version !== subscriptionVersion) return;
          const reply = replySchema.safeParse(value);
          if (!reply.success) {
            subscribedProject = undefined;
            return;
          }
          const result = reply.data;
          if (!result.ok) {
            subscribedProject = undefined;
            if (
              result.code === 'FORBIDDEN' &&
              selection?.projectId ===
                readProject(newestPath.current)?.projectId
            )
              refresh();
            return;
          }
          if (selection) refreshProject(selection.projectId);
        })
        .catch(() => {
          if (version === subscriptionVersion) subscribedProject = undefined;
        });
    }

    async function recoverSession() {
      if (attemptedRecovery) return;
      attemptedRecovery = true;
      try {
        const active = await renewSession();
        if (!mounted) return;
        if (active) socket.connect();
        else void client.invalidateQueries({ queryKey: ['/api/auth/me'] });
      } catch {
        // The normal HTTP views remain available during a temporary connection failure.
      }
    }

    updatePath.current = subscribe;
    const onFocus = () => {
      if (!socket.connected && !socket.active) {
        attemptedRecovery = false;
        socket.connect();
      } else if (socket.connected) subscribe(newestPath.current);
    };
    window.addEventListener('focus', onFocus);
    socket.on('connect', () => {
      attemptedRecovery = false;
      subscribedProject = undefined;
      subscribe(newestPath.current);
      refreshInbox();
    });
    socket.on('connect_error', (failure) => {
      if (failure.message === 'SESSION_REQUIRED') void recoverSession();
    });
    socket.on('disconnect', (reason) => {
      subscribedProject = undefined;
      subscriptionVersion++;
      if (mounted && reason === 'io server disconnect') void recoverSession();
    });
    socket.on('project:changed', ({ projectId }) => {
      refreshProject(projectId);
    });
    socket.on('project:revoked', ({ projectId }) => {
      if (projectId === readProject(newestPath.current)?.projectId) refresh();
    });
    socket.on('notifications:changed', refreshInbox);
    socket.on('realtime:sync', () => {
      refreshInbox();
      refreshProject();
    });
    socket.connect();
    return () => {
      mounted = false;
      updatePath.current = null;
      clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
      socket.disconnect();
    };
  }, [client]);

  return null;
}
