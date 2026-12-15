import { MembersList } from '../../../../../features/teams/members-list';
import { Pager, TeamHeading } from '../../../../../features/teams/team-layout';
import {
  membersPage,
  pageNumber,
  teamDetail,
} from '../../../../../features/teams/team-queries';

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { teamId } = await params;
  const team = await teamDetail(teamId, '/members');
  const result = await membersPage(
    teamId,
    pageNumber((await searchParams).page),
  );
  return (
    <TeamHeading team={team}>
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-base font-semibold">
          Members{' '}
          <span className="font-normal text-slate-600">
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
    </TeamHeading>
  );
}
