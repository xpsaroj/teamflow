'use client';

import { use } from 'react';
import { useResources } from '../../../../../../features/auth/queries';
import { MembersList } from '../../../../../../features/teams/members-list';
import { Pager } from '../../../../../../features/teams/team-layout';
import {
  membersPage,
  pageNumber,
  teamDetail,
} from '../../../../../../features/teams/team-queries';

export default function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { teamId } = use(params);
  const page = pageNumber(use(searchParams).page);
  const [team, result] = useResources(
    teamDetail(teamId),
    membersPage(teamId, page),
  );
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="mb-4 text-base font-semibold">
        Members{' '}
        <span className="font-normal text-quiet">
          ({result.meta.totalItems})
        </span>
      </h2>
      <MembersList
        teamId={teamId}
        members={result.data}
        manageable={team.role === 'ADMIN'}
      />
      <Pager path={'/teams/' + teamId + '/members'} page={result.meta} />
    </section>
  );
}
