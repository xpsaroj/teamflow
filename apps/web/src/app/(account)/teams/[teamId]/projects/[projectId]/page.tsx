import { CalendarDays, Flag } from 'lucide-react';
import Link from 'next/link';
import { textLink } from '../../../../../../components/ui/auth-button';
import { projectPath } from '../../../../../../features/projects/contracts';
import { ProjectPage } from '../../../../../../features/projects/project-page';
import {
  PeopleLabel,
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
  const project = await projectDetail(teamId, projectId);
  const people = await projectPeople(teamId, projectId, { page: 1, limit: 4 });
  return (
    <ProjectPage project={project} tab="overview">
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <section className="grid gap-4 self-start rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">Overview</h2>
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
            {project.description || 'No project description yet.'}
          </p>
          <dl className="grid gap-3 border-t border-slate-100 pt-4 min-[430px]:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <CalendarDays
                size={19}
                className="mt-1 shrink-0 text-cyan-800"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-slate-600">Start date</dt>
                <dd className="text-sm font-medium">
                  {project.startDate
                    ? formatDate(project.startDate)
                    : 'Unscheduled'}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Flag
                size={19}
                className="mt-1 shrink-0 text-cyan-800"
                aria-hidden="true"
              />
              <div>
                <dt className="text-xs text-slate-600">Deadline</dt>
                <dd className="text-sm font-medium">
                  {project.dueDate
                    ? formatDate(project.dueDate)
                    : 'No deadline'}
                </dd>
              </div>
            </div>
          </dl>
        </section>
        <section className="grid gap-4 self-start rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold">
            <PeopleLabel>
              Members{' '}
              <span className="text-sm text-slate-600">
                {people.meta.totalItems}
              </span>
            </PeopleLabel>
          </h2>
          {people.data.length ? (
            <ul className="grid gap-3">
              {people.data.map((member) => (
                <li key={member.id} className="flex items-center gap-2.5">
                  <ProjectAvatar member={member} />
                  <span className="break-words text-sm text-slate-700">
                    {member.name}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">No members assigned.</p>
          )}
          <Link
            href={projectPath(teamId, projectId) + '/members'}
            className={textLink}
          >
            View members
          </Link>
        </section>
        <section
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:col-span-2"
          aria-label="Project task progress"
        >
          <ProjectProgress progress={project.progress} breakdown />
        </section>
      </div>
    </ProjectPage>
  );
}
