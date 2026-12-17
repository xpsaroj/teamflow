import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { taskStatus } from '../../database/schema';
import {
  ProjectTaskParams,
  TaskListDto,
  type Status,
} from '../tasks/tasks.dto';

const ifProvided = (_object: unknown, value: unknown) => value !== undefined;

export class BoardQueryDto extends TaskListDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  backlog = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  todo = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  inProgress = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  inReview = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  done = 1;
}

export class MoveTaskDto {
  @IsIn(taskStatus.enumValues)
  sourceStatus!: Status;

  @IsIn(taskStatus.enumValues)
  targetStatus!: Status;

  @ValidateIf(ifProvided)
  @IsUUID()
  anchorId?: string;

  @ValidateIf(ifProvided)
  @IsIn(['before', 'after'])
  placement?: 'before' | 'after';
}

export class BoardColumnParams extends ProjectTaskParams {
  @IsUUID()
  columnId!: string;
}

export class RenameColumnDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 48)
  name!: string;
}

export class ReorderColumnsDto {
  @IsArray()
  @ArrayMinSize(taskStatus.enumValues.length)
  @ArrayMaxSize(taskStatus.enumValues.length)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  columnIds!: string[];
}
