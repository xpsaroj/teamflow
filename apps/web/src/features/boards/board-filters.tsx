import { controlStyle } from '../../components/ui/form-field';
import { Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { AuthButton, textLink } from '../../components/ui/auth-button';
import {
  taskPriority,
  taskPriorityNames,
  type TaskLabel,
} from '../tasks/contracts';
import type { BoardSearch } from './contracts';

export function BoardFilters({
  path,
  filters,
  labels,
}: {
  path: string;
  filters: BoardSearch;
  labels: TaskLabel[];
}) {
  return (
    <Form
      action={path}
      className="flex flex-wrap items-end gap-x-3 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3"
      key={JSON.stringify(filters)}
    >
      <div className="grid min-w-0 grow basis-48 gap-1.5 text-xs font-medium md:max-w-sm">
        <label htmlFor="board-search">Search board</label>
        <span className="relative">
          <Search
            aria-hidden="true"
            size={17}
            className="absolute top-3 left-2.5 text-quiet"
          />
          <input
            id="board-search"
            name="search"
            type="search"
            maxLength={120}
            placeholder="Find a task"
            defaultValue={filters.search}
            className={controlStyle + ' pl-9'}
          />
        </span>
      </div>
      <div className="grid min-w-0 grow basis-28 gap-1.5 text-xs font-medium md:max-w-40">
        <label htmlFor="board-priority">Priority</label>
        <select
          id="board-priority"
          name="priority"
          defaultValue={filters.priority ?? ''}
          className={controlStyle}
        >
          <option value="">Any priority</option>
          {taskPriority.options.map((priority) => (
            <option key={priority} value={priority}>
              {taskPriorityNames[priority]}
            </option>
          ))}
        </select>
      </div>
      {labels.length > 0 && (
        <div className="grid min-w-0 grow basis-28 gap-1.5 text-xs font-medium md:max-w-44">
          <label htmlFor="board-label">Label</label>
          <select
            id="board-label"
            name="label"
            defaultValue={filters.label ?? ''}
            className={controlStyle}
          >
            <option value="">Any label</option>
            {filters.label &&
              !labels.some(({ id }) => id === filters.label) && (
                <option value={filters.label}>Selected label</option>
              )}
            {labels.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}
      <label className="flex min-h-10 items-center gap-2 text-sm text-secondary">
        <input
          type="checkbox"
          name="overdue"
          value="true"
          defaultChecked={filters.overdue === 'true'}
          className="size-4 accent-primary"
        />{' '}
        Overdue only
      </label>
      <AuthButton>Apply filters</AuthButton>
      <Link href={path} className={textLink + ' self-center'}>
        Clear
      </Link>
    </Form>
  );
}
