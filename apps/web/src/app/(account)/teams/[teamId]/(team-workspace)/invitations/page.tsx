'use client';

import { use } from 'react';
import { useResources } from '../../../../../../features/auth/queries';
import { notFound } from 'next/navigation';
import {
  InvitationsList,
  InviteForm,
} from '../../../../../../features/invitations/team-invitations';
import { Pager } from '../../../../../../features/teams/team-layout';
import {
  invitationsPage,
  pageNumber,
  teamDetail,
} from '../../../../../../features/teams/team-queries';

export default function TeamInvitationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { teamId } = use(params);
  const [team] = useResources(teamDetail(teamId));
  if (team.role === 'TEAM_MEMBER') notFound();
  const [result] = useResources(
    invitationsPage(teamId, pageNumber(use(searchParams).page)),
  );

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_19rem]">
      <section className="self-start rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold">Pending invitations</h2>
        <InvitationsList teamId={teamId} invitations={result.data} />
        <Pager path={'/teams/' + teamId + '/invitations'} page={result.meta} />
      </section>
      <section className="self-start rounded-lg border border-line bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold">Invite a teammate</h2>
        <InviteForm teamId={teamId} actorRole={team.role} />
      </section>
    </div>
  );
}
