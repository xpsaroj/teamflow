import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { PaginationDto } from '../../common/pagination';

export class InboxQueryDto extends PaginationDto {
  @ApiProperty({ required: false, enum: ['all', 'unread'], default: 'all' })
  @IsIn(['all', 'unread'])
  view: 'all' | 'unread' = 'all';
}
