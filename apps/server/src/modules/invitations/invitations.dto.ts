import { IsIn, IsString, Matches } from 'class-validator';
import { teamRole } from '../../database/schema';
import { EmailDto } from '../auth/auth.dto';
import type { TeamRole } from '../teams/team-access';
import { invitationTokenPattern } from './invitation-token';

export class CreateInvitationDto extends EmailDto {
  @IsIn(teamRole.enumValues)
  role!: TeamRole;
}

export class InvitationTokenDto {
  @IsString()
  @Matches(invitationTokenPattern, {
    message: 'The invitation link is invalid',
  })
  token!: string;
}

export class DecideInvitationDto extends InvitationTokenDto {
  @IsIn(['ACCEPTED', 'REJECTED'])
  decision!: 'ACCEPTED' | 'REJECTED';
}
