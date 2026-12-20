import { controlStyle } from '../../components/ui/form-field';
import { Filter, Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { AuthButton, textLink } from '../../components/ui/auth-button';
import {
  taskPriority,
  taskPriorityNames,
  taskSort,
  taskStatus,
  taskStatusNames,
  type TaskLabel,
  type TaskPerson,
  type TaskSearch,
} from './contracts';
import { AssigneeFilter } from './task-assignees';

const sorts: Record<(typeof taskSort.options)[number], string> = {
  updated: 'Recently updated',
  due: 'Due date',
  priority: 'Highest priority',
  title: 'Title A–Z',
};

export function TaskFilter({
  path,
  projectPath,
  filters,
  labels,
  people,
  hasMore,
}: {
  path: string;
  projectPath: string;
  hasMore: boolean;
  filters: TaskSearch;
  labels: TaskLabel[];
  people: TaskPerson[];
}) {
  return (
    <Form
      action={path}
      className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Filter aria-hidden="true" size={17} className="text-accent" />
        <h3 className="text-sm font-semibold">Filter tasks</h3>
      </div>
      <div
        className="grid gap-x-3 gap-y-3 min-[490px]:grid-cols-2 sm:grid-cols-3"
        key={JSON.stringify(filters)}
      >
        <label className="grid gap-1.5 text-xs font-medium min-[490px]:col-span-2">
          Search tasks
          <span className="relative">
            <Search
              aria-hidden="true"
              size={16}
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3 text-quiet"
            />
            <input
              name="search"
              type="search"
              defaultValue={filters.search}
              maxLength={120}
              placeholder="Search by title or description"
              className={controlStyle + ' pl-9'}
            />
          </span>
        </label>
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor="task-filter-sort">Sort by</label>
          <select
            id="task-filter-sort"
            name="sort"
            defaultValue={filters.sort ?? 'updated'}
            className={controlStyle}
          >
            {taskSort.options.map((option) => (
              <option key={option} value={option}>
                {sorts[option]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor="task-filter-status">Status</label>
          <select
            id="task-filter-status"
            name="status"
            defaultValue={filters.status ?? ''}
            className={controlStyle}
          >
            <option value="">All statuses</option>
            {taskStatus.options.map((status) => (
              <option key={status} value={status}>
                {taskStatusNames[status]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor="task-filter-priority">Priority</label>
          <select
            id="task-filter-priority"
            name="priority"
            defaultValue={filters.priority ?? ''}
            className={controlStyle}
          >
            <option value="">All priorities</option>
            {taskPriority.options.map((priority) => (
              <option key={priority} value={priority}>
                {taskPriorityNames[priority]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5 text-xs font-medium">
          <label htmlFor="task-filter-label">Label</label>
          <select
            id="task-filter-label"
            name="label"
            defaultValue={filters.label ?? ''}
            className={controlStyle}
          >
            <option value="">All labels</option>
            {filters.label &&
              !labels.some(({ id }) => id === filters.label) && (
                <option value={filters.label}>Selected label</option>
              )}
            {labels.map((label) => (
              <option key={label.id} value={label.id}>
                {label.name}
              </option>
            ))}
          </select>
        </div>
        <AssigneeFilter
          path={projectPath}
          initial={people}
          value={filters.assignee}
          hasMore={hasMore}
        />
        <label className="flex items-center gap-2 self-center text-sm text-secondary">
          <input
            type="checkbox"
            name="overdue"
            value="true"
            defaultChecked={filters.overdue === 'true'}
            className="size-4 accent-primary"
          />{' '}
          Overdue only
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <AuthButton variant="secondary" className="gap-2">
          <Filter aria-hidden="true" size={14} /> Apply filters
        </AuthButton>
        <Link href={path} className={textLink}>
          Clear filters
        </Link>
      </div>
    </Form>
  );
}
