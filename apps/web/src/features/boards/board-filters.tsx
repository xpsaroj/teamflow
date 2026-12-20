import { Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { AuthButton, textLink } from '../../components/ui/auth-button';
import { controlStyle } from '../../components/ui/form-field';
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
  const hasLabels = labels.length > 0 || Boolean(filters.label);
  return (
    <Form
      action={path}
      className="grid min-w-0 grid-cols-2 items-end gap-3 @xl:flex @xl:flex-wrap"
      key={JSON.stringify(filters)}
    >
      <label className="col-span-2 grid min-w-0 gap-1.5 text-xs font-semibold @xl:flex-[2_1_12rem]">
        Search board
        <span className="relative">
          <Search
            aria-hidden="true"
            size={17}
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3 text-quiet"
          />
          <input
            name="search"
            type="search"
            maxLength={120}
            placeholder="Find a task"
            defaultValue={filters.search}
            className={controlStyle + ' pl-9'}
          />
        </span>
      </label>
      <label className="grid min-w-0 gap-1.5 text-xs font-semibold @xl:flex-[1_1_7rem]">
        Priority
        <select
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
      </label>
      {hasLabels && (
        <label className="grid min-w-0 gap-1.5 text-xs font-semibold @xl:flex-[1_1_7rem]">
          Label
          <select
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
        </label>
      )}
      <label className="col-start-1 row-start-3 flex min-h-10 items-center gap-2 text-sm text-secondary @xl:col-auto @xl:row-auto">
        <input
          type="checkbox"
          name="overdue"
          value="true"
          defaultChecked={filters.overdue === 'true'}
          className="size-4 shrink-0 accent-primary"
        />
        Overdue only
      </label>
      <div className="col-start-2 row-start-3 flex flex-wrap items-center gap-2 @xl:col-auto @xl:row-auto">
        <AuthButton variant="secondary" className="px-3">
          Apply filters
        </AuthButton>
        {Object.values(filters).some(Boolean) && (
          <Link href={path} className={textLink}>
            Clear filters
          </Link>
        )}
      </div>
    </Form>
  );
}
