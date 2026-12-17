import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { Server, type ServerOptions } from 'socket.io';

export class RealtimeAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origin: string,
  ) {
    super(app);
  }

  override createIOServer(
    port: number,
    options?: Partial<ServerOptions>,
  ): unknown {
    const server: unknown = super.createIOServer(port, {
      ...options,
      allowRequest: (request, callback) => {
        callback(null, request.headers.origin === this.origin);
      },
    } satisfies Partial<ServerOptions>);
    if (!(server instanceof Server))
      throw new Error('Socket.IO failed to start');
    return server;
  }
}
