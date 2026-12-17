import { Transform } from 'class-transformer';
import {
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination';
import { TaskParams } from '../tasks/tasks.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
export class CommentInputDto {
  @Transform(trim)
  @IsString()
  @Length(1, 4000)
  body!: string;
}
export class CommentParams extends TaskParams {
  @IsUUID()
  commentId!: string;
}
export class MentionSearchDto {
  @Transform(trim)
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class CommentPageDto extends PaginationDto {
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  focus?: string;
}
