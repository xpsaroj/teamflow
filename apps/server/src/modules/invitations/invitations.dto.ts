import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';
import { teamRole } from '../../database/schema';
import { EmailDto } from '../auth/auth.dto';
import type { TeamRole } from '../teams/team-access';
import { invitationTokenPattern } from './invitation-token';

export class CreateInvitationDto extends EmailDto {
  @ApiProperty({ enum: teamRole.enumValues })
  @IsIn(teamRole.enumValues)
  role!: TeamRole;
}

export class InvitationTokenDto {
  @ApiProperty({ writeOnly: true })
  @IsString()
  @Matches(invitationTokenPattern, {
    message: 'The invitation link is invalid',
  })
  token!: string;
}

export class DecideInvitationDto extends InvitationTokenDto {
  @ApiProperty({ enum: ['ACCEPTED', 'REJECTED'] })
  @IsIn(['ACCEPTED', 'REJECTED'])
  decision!: 'ACCEPTED' | 'REJECTED';
}
