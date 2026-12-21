import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID, Matches, ValidateIf } from 'class-validator';
import { PaginationDto } from '../../common/pagination';

const ifPresent = (_object: unknown, value: unknown) => value !== undefined;
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

export class CalendarQuery extends PaginationDto {
  @ApiProperty({ format: 'date' })
  @Matches(dateOnly)
  @IsDateString({ strict: true })
  from!: string;

  @ApiProperty({ format: 'date' })
  @Matches(dateOnly)
  @IsDateString({ strict: true })
  to!: string;

  @ApiProperty({ format: 'date' })
  @Matches(dateOnly)
  @IsDateString({ strict: true })
  date!: string;

  @ApiProperty({ required: false, format: 'uuid' })
  @ValidateIf(ifPresent)
  @IsUUID()
  projectId?: string;
}
