import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import {
  Injectable,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { workerRegistry } from '../metrics/worker-metrics';
import { VerificationWorker } from './verification.worker';
import { DeadlineWorker } from './deadline.worker';
import { InvitationEmailWorker } from './invitation-email.worker';
import { PasswordResetWorker } from './password-reset.worker';

@Injectable()
export class WorkerHealth
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly server = createServer();

  constructor(
    private readonly verification: VerificationWorker,
    private readonly reset: PasswordResetWorker,
    private readonly invitations: InvitationEmailWorker,
    private readonly deadlines: DeadlineWorker,
  ) {}

  onApplicationBootstrap(): void {
    this.server.on('request', (request, response) => {
      if (request.url === '/metrics') {
        this.serveMetrics(request, response);
        return;
      }
      if (request.url !== '/health') {
        response.writeHead(404).end();
        return;
      }
      const ready =
        this.verification.isReady() &&
        this.reset.isReady() &&
        this.invitations.isReady() &&
        this.deadlines.isReady();
      response.writeHead(ready ? 200 : 503).end();
    });
    this.server.listen(4001, '0.0.0.0');
  }

  private serveMetrics(
    request: IncomingMessage,
    response: ServerResponse,
  ): void {
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end();
      return;
    }
    void workerRegistry.metrics().then(
      (body) => {
        response
          .writeHead(200, {
            'Content-Type': workerRegistry.contentType,
            'Cache-Control': 'no-store',
          })
          .end(body);
      },
      () => {
        response.writeHead(503).end();
      },
    );
  }

  beforeApplicationShutdown(): void {
    this.server.close();
  }
}
