import { ArrowRight, CalendarDays, Flag, UsersRound } from 'lucide-react';
import Link from 'next/link';
import {
  primaryLink,
  textLink,
} from '../../../../../../components/ui/auth-button';
import { projectPath } from '../../../../../../features/projects/contracts';
import { ProjectPage } from '../../../../../../features/projects/project-page';
import {
  ProjectAvatar,
  ProjectProgress,
} from '../../../../../../features/projects/project-visuals';
import {
  projectDetail,
  projectPeople,
} from '../../../../../../features/projects/queries';
import { formatDate } from '../../../../../../features/teams/contracts';

export default async function ProjectOverview({
  params,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
}) {
  const { teamId, projectId } = await params;
  const path = projectPath(teamId, projectId);
  const project = await projectDetail(teamId, projectId);
  const people = await projectPeople(teamId, projectId, { page: 1, limit: 4 });

  const dates = [
    { icon: CalendarDays, label: 'Start date', value: project.startDate },
    { icon: Flag, label: 'Deadline', value: project.dueDate },
  ];

  return (
    <ProjectPage project={project} tab="overview">
      <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
        <div className="grid min-w-0 gap-4">
          <section
            className="grid min-w-0 gap-5 rounded-xl bg-surface p-4 ring-1 ring-line sm:p-5"
            aria-label="Project task progress"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Progress</h2>
              <Link href={path + '/board'} className={primaryLink + ' gap-2'}>
                Open board <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <ProjectProgress progress={project.progress} breakdown />
          </section>

          <section className="grid min-w-0 gap-4 rounded-xl bg-surface p-4 ring-1 ring-line sm:p-5">
            <h2 className="text-lg font-semibold">Project details</h2>
            <p className="text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere] text-secondary">
              {project.description || 'No project description yet.'}
            </p>
            <dl className="grid gap-2.5 min-[400px]:grid-cols-2">
              {dates.map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="flex min-w-0 items-center gap-3 rounded-lg bg-subtle p-3"
                >
                  <Icon
                    size={18}
                    className="shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="text-xs text-quiet">{label}</dt>
                    <dd className="text-sm font-medium">
                      {value ? (
                        <time dateTime={value}>{formatDate(value)}</time>
                      ) : (
                        'Not set'
                      )}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="grid min-w-0 gap-4 rounded-xl bg-surface p-4 ring-1 ring-line sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <UsersRound
                size={18}
                className="text-accent"
                aria-hidden="true"
              />
              Members{' '}
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-secondary">
                {people.meta.totalItems}
              </span>
            </h2>
            <Link href={path + '/members'} className={textLink}>
              View members
            </Link>
          </div>
          {people.data.length ? (
            <ul className="grid gap-2">
              {people.data.map((member) => (
                <li
                  key={member.id}
                  className="flex min-w-0 items-center gap-2.5 rounded-lg bg-subtle p-2"
                >
                  <ProjectAvatar member={member} />
                  <span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">
                    {member.name}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-subtle p-3 text-sm text-quiet">
              No members assigned.
            </p>
          )}
        </section>
      </div>
    </ProjectPage>
  );
}
