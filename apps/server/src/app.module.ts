import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { TeamsModule } from './modules/teams/teams.module';

@Module({
  imports: [
    HealthModule,
    AuthModule,
    TeamsModule,
    InvitationsModule,
    ProjectsModule,
  ],
})
export class AppModule {}
