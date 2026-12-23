'use client';

import { use } from 'react';
import { useResources } from '../../../../../../../features/auth/queries';
import { Search, UserPlus } from 'lucide-react';
import Form from 'next/form';
import { AuthButton } from '../../../../../../../components/ui/auth-button';
import { projectPath } from '../../../../../../../features/projects/contracts';
import {
  AddProjectMember,
  ProjectMemberRow,
} from '../../../../../../../features/projects/project-people';
import { PeopleLabel } from '../../../../../../../features/projects/project-visuals';
import {
  projectDetail,
  projectPeople,
} from '../../../../../../../features/projects/queries';
import { Pager } from '../../../../../../../features/teams/team-layout';
import { pageNumber } from '../../../../../../../features/teams/team-queries';

export default function ProjectMembers({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<{ page?: string; pick?: string; search?: string }>;
}) {
  const { teamId, projectId } = use(params);
  const query = use(searchParams);
  const search =
    typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  const [project] = useResources(projectDetail(teamId, projectId));
  const canAssign = project.canManage && project.status !== 'ARCHIVED';
  const [people, candidates] = useResources(
    projectPeople(teamId, projectId, { page: pageNumber(query.page) }),
    canAssign
      ? projectPeople(teamId, projectId, {
          page: pageNumber(query.pick),
          limit: 6,
          search,
        })
      : null,
  );
  const path = projectPath(teamId, projectId) + '/members';
  return (
    <div className={'grid gap-5 ' + (candidates ? 'sm:grid-cols-2' : '')}>
      <section className="self-start rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-3 font-semibold">
          <PeopleLabel>Project members ({people.meta.totalItems})</PeopleLabel>
        </h2>
        {people.data.length ? (
          <ul className="divide-y divide-line">
            {people.data.map((member) => (
              <ProjectMemberRow
                key={member.id}
                project={project}
                member={member}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-quiet">No project members on this page.</p>
        )}
        <Pager
          path={path}
          page={people.meta}
          search={search ? { search } : undefined}
        />
      </section>
      {candidates && (
        <section className="self-start rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <UserPlus aria-hidden="true" size={18} /> Add team members
          </h2>
          <Form action={path} className="flex flex-wrap gap-2">
            <label htmlFor="project-member-search" className="sr-only">
              Find a team member
            </label>
            <input
              key={search}
              id="project-member-search"
              type="search"
              name="search"
              defaultValue={search}
              maxLength={100}
              placeholder="Search by name or email"
              className="form-control flex-1 basis-40"
            />
            <AuthButton variant="secondary" className="gap-1.5 px-2.5">
              <Search aria-hidden="true" size={16} /> Search
            </AuthButton>
          </Form>
          {candidates.data.length ? (
            <ul className="mt-2 divide-y divide-line">
              {candidates.data.map((member) => (
                <AddProjectMember
                  key={member.id}
                  project={project}
                  member={member}
                />
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-quiet">
              {search
                ? 'No eligible teammates match your search.'
                : 'Everyone on this team already belongs to the project.'}
            </p>
          )}
          <Pager
            path={path}
            page={candidates.meta}
            parameter="pick"
            search={search ? { search } : undefined}
          />
        </section>
      )}
    </div>
  );
}
