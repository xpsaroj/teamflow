import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../common/pagination';
import { taskPriority, taskStatus } from '../../database/schema';

export type Status = (typeof taskStatus.enumValues)[number];
export type Priority = (typeof taskPriority.enumValues)[number];
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const ifPresent = (_object: unknown, value: unknown) => value !== undefined;

export class ProjectTaskParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  teamId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  projectId!: string;
}

export function taskActor<Params extends ProjectTaskParams>(
  params: Params,
  actor: string,
) {
  return Object.assign(params, { actor });
}

export class TaskParams extends ProjectTaskParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  taskId!: string;
}

export class ChecklistParams extends TaskParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  checklistId!: string;
}

export class ItemParams extends ChecklistParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId!: string;
}

export class AttachmentParams extends TaskParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  attachmentId!: string;
}

export class TaskInputDto {
  @ApiProperty({ required: false, minLength: 1, maxLength: 160 })
  @Transform(trim)
  @ValidateIf(ifPresent)
  @IsString()
  @Length(1, 160)
  title?: string;

  @ApiProperty({
    required: false,
    type: String,
    nullable: true,
    maxLength: 8000,
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  description?: string | null;

  @ApiProperty({ required: false, enum: taskStatus.enumValues })
  @ValidateIf(ifPresent)
  @IsIn(taskStatus.enumValues)
  status?: Status;

  @ApiProperty({ required: false, enum: taskPriority.enumValues })
  @ValidateIf(ifPresent)
  @IsIn(taskPriority.enumValues)
  priority?: Priority;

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

  @ApiProperty({
    required: false,
    type: [String],
    uniqueItems: true,
    maxItems: 50,
  })
  @ValidateIf(ifPresent)
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  assigneeIds?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    uniqueItems: true,
    maxItems: 30,
  })
  @ValidateIf(ifPresent)
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  labelIds?: string[];
}

export class CreateTaskDto extends TaskInputDto {
  @ApiProperty({ required: true, minLength: 1, maxLength: 160 })
  declare title: string;

  @ApiProperty({ required: false, format: 'uuid' })
  @ValidateIf(ifPresent)
  @IsUUID()
  parentTaskId?: string;
}

export class TaskListDto extends PaginationDto {
  @ApiProperty({ required: false, maxLength: 120 })
  @Transform(trim)
  @ValidateIf(ifPresent)
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiProperty({ required: false, enum: taskStatus.enumValues })
  @ValidateIf(ifPresent)
  @IsIn(taskStatus.enumValues)
  status?: Status;

  @ApiProperty({ required: false, enum: taskPriority.enumValues })
  @ValidateIf(ifPresent)
  @IsIn(taskPriority.enumValues)
  priority?: Priority;

  @ApiProperty({ required: false, format: 'uuid' })
  @ValidateIf(ifPresent)
  @IsUUID()
  assignee?: string;

  @ApiProperty({ required: false, format: 'uuid' })
  @ValidateIf(ifPresent)
  @IsUUID()
  label?: string;

  @ApiProperty({ required: false, enum: ['true'] })
  @ValidateIf(ifPresent)
  @IsIn(['true'])
  overdue?: 'true';

  @ApiProperty({
    required: false,
    enum: ['updated', 'due', 'priority', 'title'],
    default: 'updated',
  })
  @IsIn(['updated', 'due', 'priority', 'title'])
  sort: 'updated' | 'due' | 'priority' | 'title' = 'updated';
}

export class LabelInputDto {
  @ApiProperty({ minLength: 1, maxLength: 48 })
  @Transform(trim)
  @IsString()
  @Length(1, 48)
  name!: string;

  @ApiProperty()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  color!: string;
}

export class TextInputDto {
  @ApiProperty({ minLength: 1, maxLength: 160 })
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  text!: string;
}

export class ItemInputDto extends TextInputDto {
  @ApiProperty({ required: false })
  @ValidateIf(ifPresent)
  @IsBoolean()
  completed?: boolean;
}

export class ItemUpdateDto {
  @ApiProperty({ required: false, minLength: 1, maxLength: 160 })
  @Transform(trim)
  @ValidateIf(ifPresent)
  @IsString()
  @Length(1, 160)
  text?: string;

  @ApiProperty({ required: false })
  @ValidateIf(ifPresent)
  @IsBoolean()
  completed?: boolean;
}

export class ActivityLimitDto extends PaginationDto {
  @ApiProperty({ required: false, minimum: 1, maximum: 100, default: 12 })
  override limit = 12;
}
