'use client';

import { useDroppable } from '@dnd-kit/core';
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Layers3,
  MoveLeft,
  MoveRight,
} from 'lucide-react';
import Link from 'next/link';
import type { SubmitEvent } from 'react';
import { AuthButton, textLink } from '../../components/ui/auth-button';
import { taskStatusNames, type Task } from '../tasks/contracts';
import { controlStyle } from '../tasks/task-visuals';
import { BoardCard } from './board-card';
import { boardPageKey, type BoardColumn, type DropLocation } from './contracts';

const accents: Record<BoardColumn['status'], string> = {
  BACKLOG: 'border-t-slate-400',
  TODO: 'border-t-sky-500',
  IN_PROGRESS: 'border-t-cyan-600',
  IN_REVIEW: 'border-t-violet-500',
  DONE: 'border-t-emerald-600',
};

export function BoardLane({
  column,
  columns,
  taskPath,
  path,
  query,
  editable,
  dragging,
  busy,
  onMove,
}: {
  column: BoardColumn;
  columns: BoardColumn[];
  taskPath: string;
  path: string;
  query: string;
  editable: boolean;
  dragging: boolean;
  busy: boolean;
  onMove: (task: Task, drop: DropLocation) => void;
}) {
  const id = 'board-lane-' + column.id;
  function pageLink(page: number) {
    const params = new URLSearchParams(query);
    const key = boardPageKey[column.status];
    if (page <= 1) params.delete(key);
    else params.set(key, String(page));
    return path + (params.size ? '?' + params.toString() : '');
  }

  return (
    <section
      aria-labelledby={id}
      data-column-status={column.status}
      className={
        'grid min-w-0 content-start gap-3 rounded-xl border border-t-4 border-slate-200 bg-slate-50 p-3 ' +
        accents[column.status]
      }
    >
      <header className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h3
            id={id}
            className="text-sm leading-6 font-semibold break-words text-slate-950"
          >
            {column.name}
          </h3>
          {column.name !== taskStatusNames[column.status] && (
            <span className="block text-xs text-slate-600">
              {taskStatusNames[column.status]}
            </span>
          )}
        </div>
        <span
          aria-label={
            column.matching === column.total
              ? String(column.total) + ' tasks'
              : String(column.matching) +
                ' of ' +
                String(column.total) +
                ' tasks'
          }
          role="img"
          className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums text-slate-700"
        >
          {column.matching === column.total
            ? column.total
            : String(column.matching) + '/' + String(column.total)}
        </span>
      </header>
      <ul aria-label={column.name + ' cards'} className="grid min-w-0 gap-2">
        {column.tasks.map((task, index) => (
          <BoardCard
            key={task.id}
            task={task}
            path={taskPath}
            enabled={editable}
            columns={columns}
            previous={column.tasks[index - 1]}
            next={column.tasks[index + 1]}
            onMove={onMove}
            busy={busy}
          />
        ))}
      </ul>
      <LaneEnd
        column={column}
        enabled={editable && !busy}
        dragging={dragging}
      />
      {column.lastPage > 1 && (
        <nav
          aria-label={column.name + ' page'}
          className="flex items-center justify-between gap-1 text-xs text-slate-700"
        >
          {column.page > 1 ? (
            <Link
              href={pageLink(column.page - 1)}
              aria-label={'Previous page in ' + column.name}
              className={textLink}
            >
              <ChevronLeft aria-hidden="true" size={16} />
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {column.page} of {column.lastPage}
          </span>
          {column.page < column.lastPage ? (
            <Link
              href={pageLink(column.page + 1)}
              aria-label={'Next page in ' + column.name}
              className={textLink}
            >
              <ChevronRight aria-hidden="true" size={16} />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}

function LaneEnd({
  column,
  enabled,
  dragging,
}: {
  column: BoardColumn;
  enabled: boolean;
  dragging: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'end-' + column.id,
    disabled: !enabled,
    data: { targetStatus: column.status },
  });
  const empty = column.tasks.length === 0;
  return (
    <div
      ref={setNodeRef}
      data-drop-end={column.status}
      className={
        'grid min-h-9 place-content-center justify-items-center gap-1.5 rounded-md border p-2 text-center text-xs ' +
        (isOver && dragging
          ? 'border-dashed border-cyan-600 bg-cyan-100 font-medium text-cyan-950'
          : dragging || empty
            ? 'border-dashed border-slate-300 text-slate-600'
            : 'border-transparent text-slate-600') +
        (empty ? ' min-h-20' : '')
      }
    >
      {empty && !dragging && <Layers3 aria-hidden="true" size={17} />}
      {dragging
        ? 'Drop at end'
        : empty
          ? column.total
            ? 'No matching cards'
            : 'No cards'
          : null}
    </div>
  );
}

export function ColumnControls({
  columns,
  busy,
  onRename,
  onReorder,
}: {
  columns: BoardColumn[];
  busy: boolean;
  onRename: (columnId: string, name: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  function rename(event: SubmitEvent<HTMLFormElement>, columnId: string) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('name');
    if (typeof name === 'string' && name.trim())
      onRename(columnId, name.trim());
  }
  function shift(index: number, offset: number) {
    const current = columns[index];
    if (!current || !columns[index + offset]) return;
    const ids = columns.map(({ id }) => id);
    ids.splice(index, 1);
    ids.splice(index + offset, 0, current.id);
    onReorder(ids);
  }

  return (
    <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <summary className="w-fit cursor-pointer rounded-sm text-sm font-semibold text-cyan-900 focus-visible:outline-2 focus-visible:outline-cyan-800">
        <Ellipsis aria-hidden="true" className="mr-1 inline" size={17} /> Manage
        columns
      </summary>
      <div className="mt-3 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {columns.map((column, index) => (
          <form
            key={column.id + ':' + column.name}
            onSubmit={(event) => {
              rename(event, column.id);
            }}
            className="grid min-w-0 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            <label
              htmlFor={'column-name-' + column.id}
              className="text-xs font-medium"
            >
              {taskStatusNames[column.status]} column name
            </label>
            <div className="flex min-w-0 flex-wrap gap-2">
              <input
                id={'column-name-' + column.id}
                name="name"
                defaultValue={column.name}
                required
                maxLength={48}
                className={controlStyle + ' min-w-24 flex-1'}
              />
              <AuthButton disabled={busy}>Rename</AuthButton>
            </div>
            <div className="flex items-center gap-2">
              <AuthButton
                type="button"
                disabled={busy || index === 0}
                aria-label={'Move ' + column.name + ' column left'}
                onClick={() => {
                  shift(index, -1);
                }}
              >
                <MoveLeft aria-hidden="true" size={16} />
              </AuthButton>
              <AuthButton
                type="button"
                disabled={busy || index === columns.length - 1}
                aria-label={'Move ' + column.name + ' column right'}
                onClick={() => {
                  shift(index, 1);
                }}
              >
                <MoveRight aria-hidden="true" size={16} />
              </AuthButton>
            </div>
          </form>
        ))}
      </div>
    </details>
  );
}
