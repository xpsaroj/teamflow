import { ApiProperty } from '@nestjs/swagger';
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
  @ApiProperty({ required: false, minimum: 1, maximum: 10_000, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  backlog = 1;

  @ApiProperty({ required: false, minimum: 1, maximum: 10_000, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  todo = 1;

  @ApiProperty({ required: false, minimum: 1, maximum: 10_000, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  inProgress = 1;

  @ApiProperty({ required: false, minimum: 1, maximum: 10_000, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  inReview = 1;

  @ApiProperty({ required: false, minimum: 1, maximum: 10_000, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  done = 1;
}

export class MoveTaskDto {
  @ApiProperty({ enum: taskStatus.enumValues })
  @IsIn(taskStatus.enumValues)
  sourceStatus!: Status;

  @ApiProperty({ enum: taskStatus.enumValues })
  @IsIn(taskStatus.enumValues)
  targetStatus!: Status;

  @ApiProperty({ required: false, format: 'uuid' })
  @ValidateIf(ifProvided)
  @IsUUID()
  anchorId?: string;

  @ApiProperty({ required: false, enum: ['before', 'after'] })
  @ValidateIf(ifProvided)
  @IsIn(['before', 'after'])
  placement?: 'before' | 'after';
}

export class BoardColumnParams extends ProjectTaskParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  columnId!: string;
}

export class RenameColumnDto {
  @ApiProperty({ minLength: 1, maxLength: 48 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ApiProperty({ minLength: 1, maxLength: 48 })
  @IsString()
  @Length(1, 48)
  name!: string;
}

export class ReorderColumnsDto {
  @ApiProperty({
    type: [String],
    uniqueItems: true,
    maxItems: taskStatus.enumValues.length,
    minItems: taskStatus.enumValues.length,
  })
  @IsArray()
  @ArrayMinSize(taskStatus.enumValues.length)
  @ArrayMaxSize(taskStatus.enumValues.length)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  columnIds!: string[];
}
