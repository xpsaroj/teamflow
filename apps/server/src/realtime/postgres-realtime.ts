import {
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Client } from 'pg';
import { databaseUrl } from '../config/database';
import { parseSignal } from './realtime-events';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class PostgresRealtime implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(PostgresRealtime.name);
  private client?: Client;
  private retry?: NodeJS.Timeout;
  private stopping = false;
  private delay = 500;
  private pending = Promise.resolve();

  constructor(private readonly gateway: RealtimeGateway) {}

  onModuleInit() {
    void this.listen();
  }

  async onApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.retry);
    const client = this.client;
    this.client = undefined;
    await client?.end().catch(() => undefined);
  }

  private enqueue(work: () => Promise<void>) {
    this.pending = this.pending.then(work).catch(() => {
      this.logger.warn('A real-time update could not be published');
    });
  }

  private async listen() {
    if (this.stopping) return;
    const client = new Client({
      connectionString: databaseUrl(),
      application_name: 'teamflow-realtime',
      connectionTimeoutMillis: 1_500,
      keepAlive: true,
    });
    this.client = client;
    const reconnect = () => {
      if (this.client !== client || this.stopping) return;
      this.client = undefined;
      void client.end().catch(() => undefined);
      this.logger.warn('PostgreSQL real-time listener disconnected');
      this.retry = setTimeout(() => {
        void this.listen();
      }, this.delay);
      this.retry.unref();
      this.delay = Math.min(this.delay * 2, 10_000);
    };
    client.on('error', reconnect);
    client.on('end', reconnect);
    client.on('notification', ({ channel, payload }) => {
      if (
        channel !== 'teamflow_realtime' ||
        this.client !== client ||
        this.stopping
      )
        return;
      const signal = parseSignal(payload);
      if (signal) this.enqueue(() => this.gateway.publish(signal));
    });
    try {
      await client.connect();
      await client.query('LISTEN teamflow_realtime');
      if (this.client === client) {
        this.delay = 500;
        this.enqueue(() => this.gateway.resync());
      }
    } catch {
      reconnect();
    }
  }
}
