import { ClipboardList, Plus } from 'lucide-react';
import Link from 'next/link';
import { primaryLink } from '../../../../../../../components/ui/auth-button';
import { EmptyState } from '../../../../../../../components/ui/empty-state';
import { projectPath } from '../../../../../../../features/projects/contracts';
import { ProjectPage } from '../../../../../../../features/projects/project-page';
import {
  projectDetail,
  projectPeople,
} from '../../../../../../../features/projects/queries';
import {
  taskPath,
  taskSearchSchema,
} from '../../../../../../../features/tasks/contracts';
import {
  taskLabels,
  taskList,
} from '../../../../../../../features/tasks/queries';
import { TaskFilter } from '../../../../../../../features/tasks/task-filter';
import { TaskRow } from '../../../../../../../features/tasks/task-visuals';
import { Pager } from '../../../../../../../features/teams/team-layout';
import { pageNumber } from '../../../../../../../features/teams/team-queries';

export default async function ProjectTasks({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { teamId, projectId } = await params;
  const query = await searchParams;
  const filters = taskSearchSchema.parse(query);
  const path = taskPath(teamId, projectId);
  const project = await projectDetail(teamId, projectId, '/tasks');
  const [result, labels, people] = await Promise.all([
    taskList(
      path,
      pageNumber(typeof query.page === 'string' ? query.page : undefined),
      filters,
    ),
    taskLabels(path),
    projectPeople(teamId, projectId, { limit: 100, page: 1 }),
  ]);
  const pagerQuery: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters))
    if (value) pagerQuery[key] = value;
  return (
    <ProjectPage project={project} tab="tasks">
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            Tasks
            <span className="rounded-full bg-strong px-2.5 py-0.5 text-xs tabular-nums text-secondary">
              {result.meta.totalItems}
            </span>
          </h2>
          {project.status !== 'ARCHIVED' && (
            <Link href={path + '/new'} className={primaryLink + ' gap-2'}>
              <Plus aria-hidden="true" size={17} /> New task
            </Link>
          )}
        </div>
        <TaskFilter
          path={path}
          projectPath={projectPath(teamId, projectId)}
          filters={filters}
          labels={labels}
          people={people.data}
          hasMore={people.meta.hasNextPage}
        />
        {result.data.length ? (
          <ul
            className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line"
            aria-label="Tasks"
          >
            {result.data.map((task) => (
              <TaskRow key={task.id} task={task} href={path + '/' + task.id} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title={
              Object.keys(pagerQuery).some((key) => key !== 'sort')
                ? 'No tasks match these filters.'
                : 'No tasks on this page.'
            }
          />
        )}
        <Pager path={path} page={result.meta} search={pagerQuery} />
      </section>
    </ProjectPage>
  );
}
