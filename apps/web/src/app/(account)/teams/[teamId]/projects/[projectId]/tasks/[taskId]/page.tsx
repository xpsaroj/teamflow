import { z } from 'zod';
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  FilePenLine,
  GitBranch,
  Plus,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import {
  primaryLink,
  textLink,
} from '../../../../../../../../components/ui/auth-button';
import { protectedResponse } from '../../../../../../../../features/auth/server-session';
import { commentPageSchema } from '../../../../../../../../features/comments/contracts';
import { TaskDiscussion } from '../../../../../../../../features/comments/task-discussion';
import { ProjectPage } from '../../../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../../../features/projects/queries';
import { taskPath } from '../../../../../../../../features/tasks/contracts';
import {
  taskActivity,
  taskDetail,
} from '../../../../../../../../features/tasks/queries';
import { TaskActivity } from '../../../../../../../../features/tasks/task-activity';
import { TaskChecklists } from '../../../../../../../../features/tasks/task-checklists';
import { TaskDelete } from '../../../../../../../../features/tasks/task-delete';
import { TaskFiles } from '../../../../../../../../features/tasks/task-files';
import {
  TaskAvatar,
  TaskDue,
  TaskPriorityPill,
  TaskStatusPill,
  TaskTag,
} from '../../../../../../../../features/tasks/task-visuals';
import { formatDate } from '../../../../../../../../features/teams/contracts';
import { pageNumber } from '../../../../../../../../features/teams/team-queries';

export default async function TaskDetails({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string; taskId: string }>;
  searchParams: Promise<{
    activity?: string;
    discussion?: string;
    comment?: string;
  }>;
}) {
  const { teamId, projectId, taskId } = await params;
  const { activity, discussion, comment } = await searchParams;
  const listPath = taskPath(teamId, projectId);
  const path = listPath + '/' + taskId;
  const [project, task] = await Promise.all([
    projectDetail(teamId, projectId, '/tasks/' + taskId),
    taskDetail(teamId, projectId, taskId),
  ]);
  const focus = z.uuid().safeParse(comment).data;
  const commentQuery = new URLSearchParams({
    page: String(pageNumber(discussion)),
  });
  if (focus) commentQuery.set('focus', focus);
  const [history, discussionPage] = await Promise.all([
    taskActivity(path, pageNumber(activity)),
    protectedResponse(
      '/api' + path + '/comments?' + commentQuery.toString(),
      commentPageSchema,
      path,
    ),
  ]);
  return (
    <ProjectPage project={project} tab="tasks">
      <article className="grid min-w-0 gap-4">
        <header className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <nav
            aria-label="Task breadcrumb"
            className="flex min-w-0 flex-wrap items-center gap-2"
          >
            <Link
              href={listPath}
              className={textLink + ' inline-flex items-center gap-1.5'}
            >
              <ArrowLeft aria-hidden="true" size={15} /> All tasks
            </Link>
            {task.parent && (
              <>
                <ChevronRight
                  aria-hidden="true"
                  size={15}
                  className="text-slate-500"
                />
                <Link
                  href={listPath + '/' + task.parent.id}
                  className={textLink + ' min-w-0 break-words'}
                >
                  {task.parent.title}
                </Link>
              </>
            )}
          </nav>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="min-w-0 flex-1 basis-56 text-xl font-semibold break-words sm:text-2xl">
              {task.title}
            </h2>
            {task.canEdit && (
              <Link href={path + '/edit'} className={primaryLink + ' gap-2'}>
                <FilePenLine aria-hidden="true" size={16} /> Edit task
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <TaskStatusPill status={task.status} />{' '}
            <TaskPriorityPill priority={task.priority} />{' '}
            <TaskDue dueDate={task.dueDate} overdue={task.overdue} />
            {task.startDate && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <CalendarDays size={15} aria-hidden="true" /> Started{' '}
                {formatDate(task.startDate)}
              </span>
            )}
          </div>
          {task.description && (
            <p className="whitespace-pre-wrap text-sm leading-6 break-words text-slate-700">
              {task.description}
            </p>
          )}
          {task.labels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {task.labels.map((label) => (
                <TaskTag key={label.id} label={label} />
              ))}
            </div>
          )}
        </header>
        <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
          <div className="grid min-w-0 gap-4">
            <TaskChecklists task={task} path={path} />
            <TaskFiles task={task} path={path} />
          </div>
          <aside className="grid min-w-0 content-start gap-4">
            <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <UsersRound
                  aria-hidden="true"
                  size={18}
                  className="text-cyan-800"
                />{' '}
                Assignees
              </h3>
              {task.assignees.length ? (
                <ul className="grid gap-2.5">
                  {task.assignees.map((person) => (
                    <li
                      key={person.id}
                      className="flex min-w-0 items-center gap-2 text-sm"
                    >
                      <TaskAvatar person={person} />
                      <span className="min-w-0 break-words">{person.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-600">Unassigned</p>
              )}
            </section>
            {!task.parent && (
              <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="flex items-center gap-2 font-semibold">
                  <GitBranch
                    aria-hidden="true"
                    size={18}
                    className="text-cyan-800"
                  />{' '}
                  Subtasks
                </h3>
                {task.subtasks.length ? (
                  <ul className="grid divide-y divide-slate-100">
                    {task.subtasks.map((child) => (
                      <li key={child.id} className="grid gap-2 py-2">
                        <Link
                          href={listPath + '/' + child.id}
                          className={textLink + ' break-words'}
                        >
                          {child.title}
                        </Link>
                        <TaskStatusPill status={child.status} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-600">No subtasks yet.</p>
                )}
                {task.canEdit && (
                  <Link
                    href={listPath + '/new?parent=' + task.id}
                    className={textLink + ' inline-flex items-center gap-1.5'}
                  >
                    <Plus aria-hidden="true" size={16} /> Add subtask
                  </Link>
                )}
              </section>
            )}
            {task.canDelete && (
              <div className="justify-self-start">
                <TaskDelete
                  path={path}
                  fallback={
                    task.parent ? listPath + '/' + task.parent.id : listPath
                  }
                  title={task.title}
                />
              </div>
            )}
          </aside>
        </div>
        <TaskDiscussion
          path={path}
          page={discussionPage}
          editable={task.canEdit}
          query={activity ? { activity } : undefined}
        />
        <TaskActivity
          result={history}
          path={path}
          query={
            discussionPage.meta.page > 1
              ? { discussion: String(discussionPage.meta.page) }
              : undefined
          }
        />
      </article>
    </ProjectPage>
  );
}
