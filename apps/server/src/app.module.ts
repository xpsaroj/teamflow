import { CalendarModule } from './modules/calendar/calendar.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { Module } from '@nestjs/common';
import { RealtimeModule } from './realtime/realtime.module';
import { MetricsModule } from './metrics/metrics.module';
import { HealthModule } from './health/health.module';
import { ActivityModule } from './modules/activity/activity.module';
import { CommentsModule } from './modules/comments/comments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { BoardsModule } from './modules/boards/boards.module';
import { AuthModule } from './modules/auth/auth.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { TeamsModule } from './modules/teams/teams.module';

@Module({
  imports: [
    HealthModule,
    MetricsModule,
    AuthModule,
    TeamsModule,
    InvitationsModule,
    ProjectsModule,
    TasksModule,
    BoardsModule,
    ActivityModule,
    CommentsModule,
    NotificationsModule,
    RealtimeModule,
    DashboardModule,
    CalendarModule,
  ],
})
export class AppModule {}
