import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Uploads } from './uploads';

@Injectable()
export class UploadCleanup implements OnModuleInit, BeforeApplicationShutdown {
  private readonly logger = new Logger(UploadCleanup.name);
  private timer?: NodeJS.Timeout;
  private active?: Promise<void>;
  private stopping = false;

  constructor(private readonly uploads: Uploads) {}

  onModuleInit() {
    this.schedule();
  }

  private schedule() {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.active = this.sweep().finally(() => {
        this.schedule();
      });
    }, 30_000);
  }

  private async sweep() {
    try {
      for (let i = 0; i < 20 && !this.stopping; i++) {
        if (!(await this.uploads.collectOne())) break;
      }
    } catch {
      this.logger.warn('File cleanup failed and will retry');
    }
  }

  async beforeApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.active;
  }
}
