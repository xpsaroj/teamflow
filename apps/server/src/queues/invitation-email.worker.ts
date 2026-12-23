import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { AuthConfig } from '../config/auth';
import { DatabaseService } from '../database/database.service';
import {
  teamInvitationEmails,
  teamInvitations,
  teams,
} from '../database/schema';
import { tokenDigest } from '../modules/auth/auth-tokens';
import { invitationToken } from '../modules/invitations/invitation-token';
import { observeWorker } from '../metrics/worker-metrics';
import { redisConnection } from '../redis/redis.service';
import { jobPolicy, logJobFailure } from './job-policy';
import { MailSender } from './mail-sender';

type InvitationJob = { invitationId?: string };
const queueName = 'team-invitation-email';
const roles = {
  ADMIN: 'admin',
  PROJECT_MANAGER: 'project manager',
  TEAM_MEMBER: 'team member',
};

@Injectable()
export class InvitationEmailWorker
  implements OnModuleInit, BeforeApplicationShutdown
{
  private readonly logger = new Logger(InvitationEmailWorker.name);
  private readonly queue = new Queue<InvitationJob>(queueName, {
    connection: {
      ...redisConnection(),
      maxRetriesPerRequest: 1,
      commandTimeout: 3_000,
    },
    defaultJobOptions: jobPolicy,
  });
  private readonly worker: Worker<InvitationJob, void>;
  private client?: { status: string };

  constructor(
    private readonly database: DatabaseService,
    private readonly config: AuthConfig,
    private readonly mail: MailSender,
  ) {
    this.worker = new Worker<InvitationJob, void>(
      queueName,
      async (job) => {
        try {
          await this.process(job);
        } catch {
          throw new Error('Invitation email processing failed');
        }
      },
      {
        connection: { ...redisConnection(), maxRetriesPerRequest: null },
        concurrency: 2,
      },
    );
    this.queue.on('error', () => {
      this.logger.warn('Invitation email queue unavailable');
    });
    observeWorker(this.worker);
    this.worker.on('error', () => {
      this.logger.warn('Invitation email worker connection unavailable');
    });
    this.worker.on('failed', (job) => {
      logJobFailure(this.logger, queueName, job);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.worker.waitUntilReady();
    await this.queue.upsertJobScheduler(
      'team-invitation-outbox',
      { every: 5_000 },
      {
        name: 'dispatch',
        data: {},
        opts: jobPolicy,
      },
    );
    this.client = await this.worker.getBackend().client;
  }

  isReady(): boolean {
    return this.client?.status === 'ready' && this.worker.isRunning();
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }

  private async process(job: Job<InvitationJob>): Promise<void> {
    const { invitationId } = job.data;
    if (!invitationId) {
      await this.dispatch();
      return;
    }

    try {
      await this.send(invitationId);
    } catch (error) {
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.finish(invitationId, 'failedAt');
      }
      throw error;
    }
  }

  private async dispatch(): Promise<void> {
    const pending = await this.database.db
      .select({
        invitationId: teamInvitationEmails.invitationId,
      })
      .from(teamInvitationEmails)
      .innerJoin(
        teamInvitations,
        eq(teamInvitations.id, teamInvitationEmails.invitationId),
      )
      .where(this.pending())
      .orderBy(
        asc(teamInvitationEmails.createdAt),
        asc(teamInvitationEmails.id),
      )
      .limit(100);
    if (pending.length === 0) return;
    await this.queue.addBulk(
      pending.map(({ invitationId }) => ({
        name: 'send',
        data: { invitationId },
        opts: { jobId: invitationId },
      })),
    );
  }

  private async send(invitationId: string): Promise<void> {
    const [invitation] = await this.database.db
      .select({
        email: teamInvitations.email,
        tokenHash: teamInvitations.tokenHash,
        role: teamInvitations.role,
        expiresAt: teamInvitations.expiresAt,
        teamName: teams.name,
      })
      .from(teamInvitationEmails)
      .innerJoin(
        teamInvitations,
        eq(teamInvitations.id, teamInvitationEmails.invitationId),
      )
      .innerJoin(teams, eq(teams.id, teamInvitations.teamId))
      .where(
        and(
          this.pending(),
          eq(teamInvitationEmails.invitationId, invitationId),
        ),
      );
    if (!invitation) return;

    const token = invitationToken(invitationId, this.config.resetSecret);
    if (tokenDigest(token) !== invitation.tokenHash)
      throw new Error('Invitation signing key changed');
    const link = new URL('/invitations', this.config.origin);
    link.hash = new URLSearchParams({ token }).toString();
    const expiration = new Intl.DateTimeFormat('en', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(invitation.expiresAt);
    await this.mail.send({
      id: `team-invitation-${invitationId}`,
      to: invitation.email,
      subject: 'You’re invited to a TeamFlow team',
      description: `You’ve been invited to join ${invitation.teamName} as a ${roles[invitation.role]}. The invitation expires on ${expiration} UTC.`,
      action: 'View invitation',
      link,
      footer:
        'Sign in or create an account with the email address that received this invitation.',
    });
    await this.finish(invitationId, 'sentAt');
  }

  private async finish(
    invitationId: string,
    outcome: 'sentAt' | 'failedAt',
  ): Promise<void> {
    await this.database.db
      .update(teamInvitationEmails)
      .set({ [outcome]: new Date() })
      .where(
        and(
          eq(teamInvitationEmails.invitationId, invitationId),
          isNull(teamInvitationEmails.sentAt),
          isNull(teamInvitationEmails.failedAt),
        ),
      );
  }

  private pending() {
    return and(
      eq(teamInvitations.status, 'PENDING'),
      gt(teamInvitations.expiresAt, new Date()),
      isNull(teamInvitationEmails.sentAt),
      isNull(teamInvitationEmails.failedAt),
    );
  }
}
