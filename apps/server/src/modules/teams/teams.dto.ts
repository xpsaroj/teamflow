import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { teamRole } from '../../database/schema';
import type { TeamRole } from './team-access';

function trimText({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class TeamInputDto {
  @ApiProperty({ minLength: 1, maxLength: 80 })
  @Transform(trimText)
  @IsString()
  @Length(1, 80)
  name!: string;

  @ApiProperty({
    required: false,
    type: String,
    nullable: true,
    maxLength: 500,
  })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;
}

export class TeamRoleDto {
  @ApiProperty({ enum: teamRole.enumValues })
  @IsIn(teamRole.enumValues)
  role!: TeamRole;
}
