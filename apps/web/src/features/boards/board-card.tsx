'use client';

import { controlStyle } from '../../components/ui/form-field';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  GitBranch,
  GripVertical,
} from 'lucide-react';
import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';
import { AuthButton } from '../../components/ui/auth-button';
import type { Task } from '../tasks/contracts';
import {
  TaskAvatar,
  TaskDue,
  TaskPriorityPill,
  TaskTag,
} from '../tasks/task-visuals';
import type { BoardColumn, ColumnStatus, DropLocation } from './contracts';

export function BoardCard({
  task,
  path,
  enabled,
  columns,
  previous,
  next,
  onMove,
  busy,
}: {
  task: Task;
  path: string;
  enabled: boolean;
  columns: BoardColumn[];
  previous?: Task;
  next?: Task;
  onMove: (task: Task, drop: DropLocation) => void;
  busy: boolean;
}) {
  const canDrag = enabled && !busy;
  const { setNodeRef, setActivatorNodeRef, listeners, isDragging } =
    useDraggable({ id: task.id, disabled: !canDrag });
  const { setNodeRef: dropRef, isOver } = useDroppable({
    id: 'card-' + task.id,
    disabled: !canDrag,
    data: {
      targetStatus: task.status,
      anchorId: task.id,
      placement: 'before',
      card: true,
    },
  });
  return (
    <li ref={dropRef} className="min-w-0">
      <article
        ref={setNodeRef}
        data-task-id={task.id}
        className={
          'grid min-w-0 gap-3 rounded-xl border bg-surface p-3 shadow-xs hover:border-control ' +
          (isOver && !isDragging
            ? 'border-focus ring-2 ring-focus'
            : 'border-line') +
          (isDragging ? ' opacity-35' : '')
        }
      >
        <div className="flex min-w-0 items-start gap-2">
          <Link
            href={path + '/' + task.id}
            className="min-w-0 flex-1 rounded-sm text-sm font-bold text-ink [overflow-wrap:anywhere] hover:text-accent focus-visible:outline-2 focus-visible:outline-focus"
          >
            {task.title}
          </Link>
          {enabled && (
            <button
              type="button"
              {...listeners}
              ref={setActivatorNodeRef}
              aria-label={'Drag ' + task.title}
              tabIndex={-1}
              disabled={busy}
              className="grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded-md text-quiet hover:bg-muted hover:text-accent active:cursor-grabbing disabled:opacity-50"
            >
              <GripVertical aria-hidden="true" size={18} />
            </button>
          )}
        </div>
        <BoardCardFacts task={task} />
        {enabled && (
          <MoveMenu
            key={task.status}
            task={task}
            columns={columns}
            previous={previous}
            next={next}
            busy={busy}
            onMove={onMove}
          />
        )}
      </article>
    </li>
  );
}

export function BoardCardPreview({ task }: { task: Task }) {
  return (
    <div className="pointer-events-none grid gap-2 rounded-lg border border-focus bg-surface p-3 text-ink shadow-lg">
      <span className="text-sm font-semibold [overflow-wrap:anywhere]">
        {task.title}
      </span>
      <BoardCardFacts task={task} />
    </div>
  );
}

function BoardCardFacts({ task }: { task: Task }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <TaskPriorityPill priority={task.priority} />
        {task.parentTaskId && (
          <span className="inline-flex items-center gap-1 text-xs text-quiet">
            <GitBranch size={13} aria-hidden="true" /> Subtask
          </span>
        )}
      </div>
      {task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <TaskTag key={label.id} label={label} />
          ))}
        </div>
      )}
      {(task.dueDate || task.assignees.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {task.dueDate && (
            <TaskDue dueDate={task.dueDate} overdue={task.overdue} />
          )}
          {task.assignees.length > 0 && (
            <span
              role="img"
              aria-label={task.assignees.map(({ name }) => name).join(', ')}
              className="ml-auto flex -space-x-1"
            >
              {task.assignees.slice(0, 2).map((person) => (
                <TaskAvatar key={person.id} person={person} />
              ))}
              {task.assignees.length > 2 && (
                <span className="grid size-8 place-items-center rounded-full border border-surface bg-muted text-xs text-secondary">
                  +{task.assignees.length - 2}
                </span>
              )}
            </span>
          )}
        </div>
      )}
    </>
  );
}

function MoveMenu({
  task,
  columns,
  previous,
  next,
  busy,
  onMove,
}: {
  task: Task;
  columns: BoardColumn[];
  previous?: Task;
  next?: Task;
  busy: boolean;
  onMove: (task: Task, destination: DropLocation) => void;
}) {
  const id = useId();
  const [target, setTarget] = useState<ColumnStatus>(task.status);
  return (
    <details>
      <summary
        aria-label={'Move ' + task.title}
        className="inline-flex min-h-8 w-fit cursor-pointer list-none items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden"
      >
        <ArrowLeftRight size={13} aria-hidden="true" /> Move
      </summary>
      <div className="grid gap-2 pt-2">
        <div className="flex flex-wrap gap-1.5">
          <MoveButton
            disabled={!previous || busy}
            onClick={() => {
              if (previous)
                onMove(task, {
                  targetStatus: task.status,
                  anchorId: previous.id,
                  placement: 'before',
                });
            }}
          >
            <ArrowUp aria-hidden="true" size={14} /> Up
          </MoveButton>
          <MoveButton
            disabled={!next || busy}
            onClick={() => {
              if (next)
                onMove(task, {
                  targetStatus: task.status,
                  anchorId: next.id,
                  placement: 'after',
                });
            }}
          >
            <ArrowDown aria-hidden="true" size={14} /> Down
          </MoveButton>
        </div>
        <label htmlFor={id} className="text-xs font-medium">
          Move to column
        </label>
        <select
          id={id}
          value={target}
          disabled={busy}
          onChange={(event) => {
            const status = columns.find(
              ({ status }) => status === event.target.value,
            )?.status;
            if (status) setTarget(status);
          }}
          className={controlStyle}
        >
          {columns.map(({ id, name, status }) => (
            <option key={id} value={status}>
              {name}
            </option>
          ))}
        </select>
        <AuthButton
          type="button"
          disabled={busy || target === task.status}
          className="justify-self-start text-xs"
          onClick={() => {
            onMove(task, { targetStatus: target });
          }}
        >
          Move card
        </AuthButton>
      </div>
    </details>
  );
}

function MoveButton({
  disabled,
  onClick,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-control px-2 text-xs font-medium text-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-45"
    >
      {children}
    </button>
  );
}
