import { Plus } from 'lucide-react';
import Link from 'next/link';
import { primaryLink } from '../../../../../../../components/ui/auth-button';
import { protectedRequest } from '../../../../../../../features/auth/server-session';
import { BoardFilters } from '../../../../../../../features/boards/board-filters';
import { ProjectBoard } from '../../../../../../../features/boards/project-board';
import {
  boardPageKey,
  boardPath,
  boardSchema,
  boardSearchSchema,
} from '../../../../../../../features/boards/contracts';
import { ProjectPage } from '../../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../../features/projects/queries';
import { taskPath } from '../../../../../../../features/tasks/contracts';
import { taskLabels } from '../../../../../../../features/tasks/queries';
import { pageNumber } from '../../../../../../../features/teams/team-queries';

export default async function BoardPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { teamId, projectId } = await params;
  const query = await searchParams;
  const path = boardPath(teamId, projectId);
  const tasks = taskPath(teamId, projectId);
  const filters = boardSearchSchema.parse(query);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value) search.set(key, value);
  for (const key of Object.values(boardPageKey)) {
    const value = query[key];
    if (typeof value === 'string') {
      const page = pageNumber(value);
      if (page > 1) search.set(key, String(page));
    }
  }
  const queryString = search.toString();
  const [project, board, labels] = await Promise.all([
    projectDetail(teamId, projectId, '/board'),
    protectedRequest('/api' + path + '?' + queryString, boardSchema, path),
    taskLabels(tasks, path),
  ]);

  return (
    <div data-board-page className="grid min-w-0 gap-5">
      <ProjectPage project={project} tab="board">
        <section className="grid min-w-0 gap-4" aria-labelledby="board-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="board-heading" className="text-xl font-semibold">
              Kanban board
            </h2>
            {board.canEdit && (
              <Link href={tasks + '/new'} className={primaryLink + ' gap-2'}>
                <Plus aria-hidden="true" size={17} /> New task
              </Link>
            )}
          </div>
          <BoardFilters path={path} filters={filters} labels={labels} />
          <ProjectBoard
            key={queryString}
            initial={board}
            path={path}
            taskPath={tasks}
            query={queryString}
          />
        </section>
      </ProjectPage>
    </div>
  );
}
