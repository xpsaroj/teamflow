import { notFound } from 'next/navigation';
import {
  InvitationsList,
  InviteForm,
} from '../../../../../features/invitations/team-invitations';
import { Pager, TeamHeading } from '../../../../../features/teams/team-layout';
import {
  invitationsPage,
  pageNumber,
  teamDetail,
} from '../../../../../features/teams/team-queries';

export default async function TeamInvitationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { teamId } = await params;
  const team = await teamDetail(teamId, '/invitations');
  if (team.role === 'TEAM_MEMBER') notFound();
  const result = await invitationsPage(
    teamId,
    pageNumber((await searchParams).page),
  );

  return (
    <TeamHeading team={team} tab="invitations">
      <div className="grid gap-5 md:grid-cols-[1fr_19rem]">
        <section className="self-start rounded-lg border border-line bg-surface p-5">
          <h2 className="mb-4 text-base font-semibold">Pending invitations</h2>
          <InvitationsList teamId={teamId} invitations={result.data} />
          <Pager
            path={'/teams/' + teamId + '/invitations'}
            page={result.meta}
          />
        </section>
        <section className="self-start rounded-lg border border-line bg-surface p-5">
          <h2 className="mb-4 text-base font-semibold">Invite a teammate</h2>
          <InviteForm teamId={teamId} actorRole={team.role} />
        </section>
      </div>
    </TeamHeading>
  );
}
