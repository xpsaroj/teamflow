'use client';

import { controlStyle } from '../../components/ui/form-field';
import { useDroppable } from '@dnd-kit/core';
import {
  ChevronLeft,
  ChevronRight,
  Layers3,
  MoveLeft,
  MoveRight,
  Settings2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useId, useRef, useState, type SubmitEvent } from 'react';
import { FormNotice, textLink } from '../../components/ui/auth-button';
import { taskStatusNames, type Task } from '../tasks/contracts';
import { taskStatusStyles } from '../tasks/task-visuals';
import { BoardCard } from './board-card';
import { boardPageKey, type BoardColumn, type DropLocation } from './contracts';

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
  const { icon: Icon, color } = taskStatusStyles[column.status];
  function pageLink(page: number) {
    const params = new URLSearchParams(query);
    const key = boardPageKey[column.status];
    if (page <= 1) params.delete(key);
    else params.set(key, String(page));
    return path + (params.size ? '?' + params.toString() : '');
  }

  return (
    <section
      id={id}
      aria-labelledby={id + '-title'}
      tabIndex={-1}
      data-column-status={column.status}
      className="grid min-w-0 content-start gap-2 rounded-xl bg-subtle p-2.5 ring-1 ring-line focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
    >
      <header className="flex min-w-0 items-start gap-2 px-0.5 pt-0.5 pb-1">
        <span
          className={
            'grid size-7 shrink-0 place-items-center rounded-md ' + color
          }
        >
          <Icon aria-hidden="true" size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            id={id + '-title'}
            className="text-sm leading-7 font-semibold text-ink [overflow-wrap:anywhere]"
          >
            {column.name}
          </h3>
          {column.name !== taskStatusNames[column.status] && (
            <span className="block text-xs text-quiet">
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
          className="mt-0.5 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums text-secondary"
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
          className="flex items-center justify-between gap-1 text-xs text-secondary"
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
        'grid min-h-8 place-content-center justify-items-center gap-1.5 rounded-lg border p-2 text-center text-xs ' +
        (isOver && dragging
          ? 'border-dashed border-focus bg-accent-soft font-medium text-accent'
          : dragging
            ? 'border-dashed border-control text-quiet'
            : 'border-transparent text-quiet') +
        (empty ? ' min-h-24 bg-surface/70' : '')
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
  error,
  message,
  onRename,
  onReorder,
}: {
  columns: BoardColumn[];
  busy: boolean;
  error: string;
  message: string;
  onRename: (columnId: string, name: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [changed, setChanged] = useState(false);
  const secondaryButton =
    'inline-flex min-h-10 items-center justify-center rounded-lg border border-control px-3 text-sm font-semibold text-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-45';

  function rename(event: SubmitEvent<HTMLFormElement>, columnId: string) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('name');
    if (typeof name !== 'string' || !name.trim()) return;
    if (columns.find(({ id }) => id === columnId)?.name === name.trim()) return;
    setChanged(true);
    onRename(columnId, name.trim());
  }
  function shift(index: number, offset: number) {
    const current = columns[index];
    if (!current || !columns[index + offset]) return;
    const ids = columns.map(({ id }) => id);
    ids.splice(index, 1);
    ids.splice(index + offset, 0, current.id);
    setChanged(true);
    onReorder(ids);
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className={secondaryButton + ' ml-auto gap-1.5'}
      >
        <Settings2 aria-hidden="true" size={16} /> Manage columns
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        onClose={() => {
          setChanged(false);
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-ink shadow-xl backdrop:bg-black/50 sm:p-5"
      >
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id={title} className="text-lg font-semibold">
              Manage columns
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Rename columns or change their order on the board.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close column settings"
            onClick={() => dialog.current?.close()}
            className="grid size-10 shrink-0 place-items-center rounded-lg text-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </header>
        <div className="grid gap-2">
          {changed && (
            <FormNotice error={error} success={busy ? undefined : message} />
          )}
          {changed && busy && (
            <p role="status" className="text-sm text-secondary">
              Saving board…
            </p>
          )}
          {columns.map((column, index) => (
            <form
              key={column.id}
              onSubmit={(event) => {
                rename(event, column.id);
              }}
              className="grid min-w-0 gap-2 rounded-lg bg-subtle p-3"
            >
              <label
                htmlFor={'column-name-' + column.id}
                className="text-xs font-medium"
              >
                {taskStatusNames[column.status]} column name
              </label>
              <div className="flex min-w-0 flex-wrap gap-2">
                <input
                  key={column.name}
                  id={'column-name-' + column.id}
                  name="name"
                  defaultValue={column.name}
                  disabled={busy}
                  required
                  maxLength={48}
                  className={controlStyle + ' min-w-24 flex-1'}
                />
                <button className={secondaryButton} disabled={busy}>
                  Rename
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={busy || index === 0}
                  aria-label={'Move ' + column.name + ' column left'}
                  onClick={() => {
                    shift(index, -1);
                  }}
                >
                  <MoveLeft aria-hidden="true" size={16} />
                </button>
                <button
                  type="button"
                  className={secondaryButton}
                  disabled={busy || index === columns.length - 1}
                  aria-label={'Move ' + column.name + ' column right'}
                  onClick={() => {
                    shift(index, 1);
                  }}
                >
                  <MoveRight aria-hidden="true" size={16} />
                </button>
              </div>
            </form>
          ))}
        </div>
      </dialog>
    </>
  );
}
