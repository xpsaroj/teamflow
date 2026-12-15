import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import {
  InvitationsController,
  TeamInvitationsController,
} from './invitations.controller';
import { InvitationsService } from './invitations.service';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [InvitationsController, TeamInvitationsController],
  providers: [InvitationsService],
})
export class InvitationsModule {}
