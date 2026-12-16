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
  @IsUUID()
  teamId!: string;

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
  @IsUUID()
  taskId!: string;
}

export class ChecklistParams extends TaskParams {
  @IsUUID()
  checklistId!: string;
}

export class ItemParams extends ChecklistParams {
  @IsUUID()
  itemId!: string;
}

export class AttachmentParams extends TaskParams {
  @IsUUID()
  attachmentId!: string;
}

export class TaskInputDto {
  @Transform(trim)
  @ValidateIf(ifPresent)
  @IsString()
  @Length(1, 160)
  title?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  description?: string | null;

  @ValidateIf(ifPresent)
  @IsIn(taskStatus.enumValues)
  status?: Status;

  @ValidateIf(ifPresent)
  @IsIn(taskPriority.enumValues)
  priority?: Priority;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  startDate?: string | null;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  dueDate?: string | null;

  @ValidateIf(ifPresent)
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  assigneeIds?: string[];

  @ValidateIf(ifPresent)
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  labelIds?: string[];
}

export class CreateTaskDto extends TaskInputDto {
  @ValidateIf(ifPresent)
  @IsUUID()
  parentTaskId?: string;
}

export class TaskListDto extends PaginationDto {
  @Transform(trim)
  @ValidateIf(ifPresent)
  @IsString()
  @MaxLength(120)
  search?: string;

  @ValidateIf(ifPresent)
  @IsIn(taskStatus.enumValues)
  status?: Status;

  @ValidateIf(ifPresent)
  @IsIn(taskPriority.enumValues)
  priority?: Priority;

  @ValidateIf(ifPresent)
  @IsUUID()
  assignee?: string;

  @ValidateIf(ifPresent)
  @IsUUID()
  label?: string;

  @ValidateIf(ifPresent)
  @IsIn(['true'])
  overdue?: 'true';

  @IsIn(['updated', 'due', 'priority', 'title'])
  sort: 'updated' | 'due' | 'priority' | 'title' = 'updated';
}

export class LabelInputDto {
  @Transform(trim)
  @IsString()
  @Length(1, 48)
  name!: string;

  @Matches(/^#[0-9a-fA-F]{6}$/)
  color!: string;
}

export class TextInputDto {
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  text!: string;
}

export class ItemInputDto extends TextInputDto {
  @ValidateIf(ifPresent)
  @IsBoolean()
  completed?: boolean;
}

export class ItemUpdateDto {
  @Transform(trim)
  @ValidateIf(ifPresent)
  @IsString()
  @Length(1, 160)
  text?: string;

  @ValidateIf(ifPresent)
  @IsBoolean()
  completed?: boolean;
}

export class ActivityLimitDto extends PaginationDto {
  override limit = 12;
}
