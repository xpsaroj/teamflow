import { createServer } from 'node:http';
import {
  Injectable,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { DeadlineWorker } from './deadline.worker';
import { InvitationEmailWorker } from './invitation-email.worker';
import { PasswordResetWorker } from './password-reset.worker';

@Injectable()
export class WorkerHealth
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly server = createServer();

  constructor(
    private readonly reset: PasswordResetWorker,
    private readonly invitations: InvitationEmailWorker,
    private readonly deadlines: DeadlineWorker,
  ) {}

  onApplicationBootstrap(): void {
    this.server.on('request', (request, response) => {
      if (request.url !== '/health') {
        response.writeHead(404).end();
        return;
      }
      const ready =
        this.reset.isReady() &&
        this.invitations.isReady() &&
        this.deadlines.isReady();
      response.writeHead(ready ? 200 : 503).end();
    });
    this.server.listen(4001, '127.0.0.1');
  }

  beforeApplicationShutdown(): void {
    this.server.close();
  }
}
