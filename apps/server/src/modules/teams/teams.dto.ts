import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { teamRole } from '../../database/schema';
import type { TeamRole } from './team-access';

function trimText({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class TeamInputDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 80)
  name!: string;

  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;
}

export class TeamRoleDto {
  @IsIn(teamRole.enumValues)
  role!: TeamRole;
}
