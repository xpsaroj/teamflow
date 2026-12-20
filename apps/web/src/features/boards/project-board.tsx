'use client';

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { ListFilter } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { controlStyle } from '../../components/ui/form-field';
import { apiRequest, AuthRequestError, errorMessage } from '../auth/auth-api';
import { boardChangedEvent } from '../realtime/live-updates';
import { taskStatus, type Task, type TaskLabel } from '../tasks/contracts';
import { BoardCardPreview } from './board-card';
import { BoardLane, ColumnControls } from './board-columns';
import { BoardFilters } from './board-filters';
import {
  boardSchema,
  type Board,
  type BoardSearch,
  type DropLocation,
} from './contracts';

const dropData = z.object({
  targetStatus: taskStatus,
  anchorId: z.uuid().optional(),
  placement: z.enum(['before', 'after']).optional(),
  card: z.boolean().optional(),
});
function moveCard(board: Board, task: Task, drop: DropLocation): Board {
  return {
    ...board,
    columns: board.columns.map((column) => {
      const source = column.status === task.status;
      const target = column.status === drop.targetStatus;
      if (!source && !target) return column;
      const cards = column.tasks.filter(({ id }) => id !== task.id);
      if (target) {
        const anchor = cards.findIndex(({ id }) => id === drop.anchorId);
        const index =
          anchor < 0
            ? cards.length
            : anchor + (drop.placement === 'after' ? 1 : 0);
        if (anchor >= 0 || column.page === column.lastPage)
          cards.splice(index, 0, {
            ...task,
            status: column.status,
            overdue: column.status !== 'DONE' && task.overdue,
          });
      }
      const change = Number(target) - Number(source);
      return {
        ...column,
        total: column.total + change,
        matching: column.matching + change,
        tasks: cards.slice(0, board.limit),
      };
    }),
  };
}

function reorder(board: Board, ids: string[]): Board {
  const positions = new Map(ids.map((id, index) => [id, index]));
  return {
    ...board,
    columns: [...board.columns].sort(
      (left, right) =>
        (positions.get(left.id) ?? 0) - (positions.get(right.id) ?? 0),
    ),
  };
}

export function ProjectBoard({
  initial,
  path,
  taskPath,
  query,
  filters,
  labels,
}: {
  initial: Board;
  path: string;
  taskPath: string;
  query: string;
  filters: BoardSearch;
  labels: TaskLabel[];
}) {
  const router = useRouter();
  const filterId = useId();
  const [showFilters, setShowFilters] = useState(false);
  const filtered = Object.values(filters).some(Boolean);
  const contextId = useId();
  const columnsViewport = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const dropPointer = useRef<{ x: number; y: number }>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState<Task>();
  const [local, setLocal] = useState<{ source: Board; value: Board }>();
  const [remoteVersion, setRemoteVersion] = useState(0);
  const refreshedVersion = useRef(0);
  useEffect(() => {
    function markDirty() {
      setRemoteVersion((version) => version + 1);
    }
    function locateDrop(event: PointerEvent) {
      dropPointer.current = { x: event.clientX, y: event.clientY };
    }
    window.addEventListener(boardChangedEvent, markDirty);
    window.addEventListener('pointerup', locateDrop, true);
    return () => {
      window.removeEventListener(boardChangedEvent, markDirty);
      window.removeEventListener('pointerup', locateDrop, true);
    };
  }, []);
  useEffect(() => {
    if (busy || dragging || remoteVersion === refreshedVersion.current) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const endpoint = '/api' + path + (query ? '?' + query : '');
      void apiRequest(endpoint, 'GET', boardSchema)
        .then((latest) => {
          if (cancelled) return;
          refreshedVersion.current = remoteVersion;
          setLocal({ source: initial, value: latest });
        })
        .catch((failure: unknown) => {
          if (cancelled) return;
          if (
            failure instanceof AuthRequestError &&
            [401, 403, 404].includes(failure.status)
          )
            router.refresh();
          else setError(errorMessage(failure));
        });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [busy, dragging, initial, path, query, remoteVersion, router]);
  const board = local?.source === initial ? local.value : initial;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  async function save(
    suffix: string,
    data: object,
    optimistic: Board,
    confirmation: string,
  ) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    setLocal({ source: initial, value: optimistic });
    try {
      const persisted = await apiRequest(
        '/api' + path + suffix + (query ? '?' + query : ''),
        'PATCH',
        boardSchema,
        data,
      );
      setLocal({ source: initial, value: persisted });
      setMessage(confirmation);
    } catch (failure) {
      setLocal({ source: initial, value: board });
      setError(errorMessage(failure));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function onMove(task: Task, drop: DropLocation) {
    const target = board.columns.find(
      ({ status }) => status === drop.targetStatus,
    );
    if (!board.canEdit || !target || drop.anchorId === task.id) return;
    void save(
      '/tasks/' + task.id,
      { sourceStatus: task.status, ...drop },
      moveCard(board, task, drop),
      'Moved ' + task.title + ' in ' + target.name + '.',
    );
  }

  function onDragStart(event: DragStartEvent) {
    dropPointer.current = null;
    setDragging(
      board.columns
        .flatMap(({ tasks }) => tasks)
        .find(({ id }) => id === event.active.id),
    );
  }

  function onDragEnd({ over }: DragEndEvent) {
    const task = dragging;
    setDragging(undefined);
    if (!task || !over) return;
    const data = dropData.safeParse(over.data.current);
    if (!data.success || data.data.anchorId === task.id) return;
    const { card, ...location } = data.data;
    const pointer = dropPointer.current;
    if (card && pointer) {
      const target = document
        .elementsFromPoint(pointer.x, pointer.y)
        .find(
          (node) => node.getAttribute('data-task-id') === location.anchorId,
        );
      const rect = target?.getBoundingClientRect() ?? over.rect;
      location.placement =
        pointer.y > rect.top + rect.height / 2 ? 'after' : 'before';
    }
    onMove(task, location);
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid min-w-0 gap-3 rounded-xl bg-surface p-3 ring-1 ring-line sm:p-4 @min-[68rem]:grid-cols-[minmax(0,1fr)_auto] @min-[68rem]:items-end">
        <button
          type="button"
          aria-expanded={showFilters}
          aria-controls={filterId}
          onClick={() => {
            setShowFilters(!showFilters);
          }}
          className="inline-flex min-h-10 items-center gap-2 rounded-md px-1 text-sm font-bold text-secondary hover:bg-muted @xl:hidden"
        >
          <ListFilter size={17} aria-hidden="true" />{' '}
          {showFilters ? 'Hide filters' : 'Search and filter'}
          {filtered ? ' · Filters active' : ''}
        </button>
        <div
          id={filterId}
          className={showFilters ? 'min-w-0' : 'hidden min-w-0 @xl:block'}
        >
          <BoardFilters path={path} filters={filters} labels={labels} />
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label className="min-w-0 @min-[68rem]:hidden">
            <span className="sr-only">Jump to column</span>
            <select
              className={controlStyle + ' max-w-36'}
              defaultValue=""
              onChange={(event) => {
                const viewport = columnsViewport.current;
                const lane = document.getElementById(
                  'board-lane-' + event.currentTarget.value,
                );
                if (viewport && lane) {
                  const offset =
                    lane.getBoundingClientRect().left -
                    viewport.getBoundingClientRect().left;
                  viewport.scrollTo({ left: viewport.scrollLeft + offset });
                  lane.focus({ preventScroll: true });
                }
                event.currentTarget.value = '';
              }}
            >
              <option value="" disabled>
                Go to column
              </option>
              {board.columns.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {board.canManage && (
            <ColumnControls
              columns={board.columns}
              busy={busy}
              error={error}
              message={message}
              onRename={(id, name) => {
                const nameChanged = board.columns.some(
                  (column) => column.id === id && column.name !== name,
                );
                if (nameChanged)
                  void save(
                    '/columns/' + id,
                    { name },
                    {
                      ...board,
                      columns: board.columns.map((column) =>
                        column.id === id ? { ...column, name } : column,
                      ),
                    },
                    'Column renamed.',
                  );
              }}
              onReorder={(ids) => {
                void save(
                  '/columns/order',
                  { columnIds: ids },
                  reorder(board, ids),
                  'Columns reordered.',
                );
              }}
            />
          )}
        </div>
      </div>
      <div
        role="status"
        className={
          busy || message ? 'text-sm font-medium text-secondary' : 'sr-only'
        }
      >
        {busy ? 'Saving board…' : message}
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <FormNotice error={error} />
          <AuthButton
            type="button"
            onClick={() => {
              setError('');
              setLocal(undefined);
              router.refresh();
            }}
          >
            Refresh board
          </AuthButton>
        </div>
      )}
      {!board.canEdit && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm text-secondary">
          This archived board is read-only.
        </p>
      )}
      <DndContext
        id={contextId}
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDragging(undefined);
        }}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Use the Move control on a card to reorder it or change columns with the keyboard.',
          },
        }}
      >
        <div
          ref={columnsViewport}
          aria-label="Board columns"
          role="region"
          tabIndex={0}
          className="grid min-w-0 auto-cols-[minmax(clamp(12rem,76vw,19rem),1fr)] grid-flow-col items-start gap-3 overflow-x-auto overscroll-x-contain rounded-xl px-px pt-px pb-3 focus-visible:outline-2 focus-visible:outline-focus sm:auto-cols-[minmax(13rem,1fr)]"
        >
          {board.columns.map((column) => (
            <BoardLane
              key={column.id}
              columns={board.columns}
              column={column}
              taskPath={taskPath}
              path={path}
              query={query}
              editable={board.canEdit}
              busy={busy}
              dragging={Boolean(dragging)}
              onMove={onMove}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging && <BoardCardPreview task={dragging} />}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
