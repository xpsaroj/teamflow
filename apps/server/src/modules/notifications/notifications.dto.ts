import { IsIn } from 'class-validator';
import { PaginationDto } from '../../common/pagination';

export class InboxQueryDto extends PaginationDto {
  @IsIn(['all', 'unread'])
  view: 'all' | 'unread' = 'all';
}
