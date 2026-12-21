import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination';
import { projectStatus } from '../../database/schema';

export type ProjectStatus = (typeof projectStatus.enumValues)[number];
export type LiveStatus = Exclude<ProjectStatus, 'ARCHIVED'>;
const liveStatuses: LiveStatus[] = [
  'PLANNING',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
];

function trim({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class ProjectInputDto {
  @ApiProperty({ required: false, minLength: 1, maxLength: 120 })
  @Transform(trim)
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @Length(1, 120)
  name?: string;

  @ApiProperty({
    required: false,
    type: String,
    nullable: true,
    maxLength: 2000,
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiProperty({ required: false, enum: liveStatuses })
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsIn(liveStatuses)
  status?: LiveStatus;

  @ApiProperty({
    required: false,
    type: String,
    nullable: true,
    format: 'date',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  startDate?: string | null;

  @ApiProperty({
    required: false,
    type: String,
    nullable: true,
    format: 'date',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  dueDate?: string | null;
}

export class CreateProjectDto extends ProjectInputDto {
  @ApiProperty({ required: true, minLength: 1, maxLength: 120 })
  declare name: string;
}

export class ProjectListDto extends PaginationDto {
  @ApiProperty({
    required: false,
    enum: ['current', 'archived'],
    default: 'current',
  })
  @IsIn(['current', 'archived'])
  view: 'current' | 'archived' = 'current';
}

export class CandidateListDto extends PaginationDto {
  @ApiProperty({ required: false, maxLength: 100 })
  @Transform(trim)
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;
}
