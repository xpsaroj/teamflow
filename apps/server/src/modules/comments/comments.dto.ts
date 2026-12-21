import { ApiProperty } from '@nestjs/swagger';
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
  @ApiProperty({ minLength: 1, maxLength: 4000 })
  @Transform(trim)
  @IsString()
  @Length(1, 4000)
  body!: string;
}
export class CommentParams extends TaskParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  commentId!: string;
}
export class MentionSearchDto {
  @ApiProperty({ required: false, maxLength: 100 })
  @Transform(trim)
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class CommentPageDto extends PaginationDto {
  @ApiProperty({ required: false, format: 'uuid' })
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  focus?: string;
}
