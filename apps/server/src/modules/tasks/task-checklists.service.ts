import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, max } from 'drizzle-orm';
import { taskChecklistItems, taskChecklists } from '../../database/schema';
import type { Transaction } from '../teams/team-access';
import type {
  ChecklistParams,
  ItemInputDto,
  ItemParams,
  ItemUpdateDto,
  TaskParams,
  TextInputDto,
} from './tasks.dto';
import { TasksService } from './tasks.service';

const checklistLimit = 20;
const itemLimit = 100;

@Injectable()
export class TaskChecklistsService {
  constructor(private readonly tasks: TasksService) {}

  create(context: TaskParams & { actor: string }, { text }: TextInputDto) {
    return this.tasks.writeTask(context, async (tx, task) => {
      const filter = eq(taskChecklists.taskId, task.id);
      if ((await tx.$count(taskChecklists, filter)) >= checklistLimit)
        throw new ConflictException(
          'This task has reached its checklist limit',
        );
      const [row] = await tx
        .select({ position: max(taskChecklists.position) })
        .from(taskChecklists)
        .where(filter);
      const [created] = await tx
        .insert(taskChecklists)
        .values({
          taskId: task.id,
          title: text,
          position: (row?.position ?? -1) + 1,
        })
        .returning({ id: taskChecklists.id });
      if (!created) throw new Error('Checklist insert returned no row');
      return created;
    });
  }

  async rename(
    context: ChecklistParams & { actor: string },
    { text }: TextInputDto,
  ) {
    await this.tasks.writeTask(context, async (tx, task) => {
      const [updated] = await tx
        .update(taskChecklists)
        .set({ title: text })
        .where(this.checklistFilter(task.id, context.checklistId))
        .returning({ id: taskChecklists.id });
      if (!updated) throw new NotFoundException('Checklist not found');
    });
  }

  async remove(context: ChecklistParams & { actor: string }) {
    await this.tasks.writeTask(context, async (tx, task) => {
      const [deleted] = await tx
        .delete(taskChecklists)
        .where(this.checklistFilter(task.id, context.checklistId))
        .returning({ id: taskChecklists.id });
      if (!deleted) throw new NotFoundException('Checklist not found');
    });
  }

  createItem(
    context: ChecklistParams & { actor: string },
    input: ItemInputDto,
  ) {
    return this.tasks.writeTask(context, async (tx, task) => {
      await this.requireChecklist(tx, task.id, context.checklistId);
      const filter = eq(taskChecklistItems.checklistId, context.checklistId);
      if ((await tx.$count(taskChecklistItems, filter)) >= itemLimit)
        throw new ConflictException(
          'This checklist has reached its item limit',
        );
      const [row] = await tx
        .select({ position: max(taskChecklistItems.position) })
        .from(taskChecklistItems)
        .where(filter);
      const [created] = await tx
        .insert(taskChecklistItems)
        .values({
          checklistId: context.checklistId,
          text: input.text,
          completed: input.completed,
          position: (row?.position ?? -1) + 1,
        })
        .returning({ id: taskChecklistItems.id });
      if (!created) throw new Error('Checklist item insert returned no row');
      return created;
    });
  }

  async changeItem(
    context: ItemParams & { actor: string },
    input: ItemUpdateDto,
  ) {
    if (input.text === undefined && input.completed === undefined)
      throw new BadRequestException('Provide text or a completion state');
    await this.tasks.writeTask(context, async (tx, task) => {
      await this.requireChecklist(tx, task.id, context.checklistId);
      const [updated] = await tx
        .update(taskChecklistItems)
        .set({ text: input.text, completed: input.completed })
        .where(this.itemFilter(context))
        .returning({ id: taskChecklistItems.id });
      if (!updated) throw new NotFoundException('Checklist item not found');
    });
  }

  async removeItem(context: ItemParams & { actor: string }) {
    await this.tasks.writeTask(context, async (tx, task) => {
      await this.requireChecklist(tx, task.id, context.checklistId);
      const [deleted] = await tx
        .delete(taskChecklistItems)
        .where(this.itemFilter(context))
        .returning({ id: taskChecklistItems.id });
      if (!deleted) throw new NotFoundException('Checklist item not found');
    });
  }

  private checklistFilter(taskId: string, checklistId: string) {
    return and(
      eq(taskChecklists.id, checklistId),
      eq(taskChecklists.taskId, taskId),
    );
  }

  private itemFilter(context: ItemParams) {
    return and(
      eq(taskChecklistItems.id, context.itemId),
      eq(taskChecklistItems.checklistId, context.checklistId),
    );
  }

  private async requireChecklist(
    tx: Transaction,
    taskId: string,
    checklistId: string,
  ) {
    if (
      !(await tx.$count(
        taskChecklists,
        this.checklistFilter(taskId, checklistId),
      ))
    )
      throw new NotFoundException('Checklist not found');
  }
}
