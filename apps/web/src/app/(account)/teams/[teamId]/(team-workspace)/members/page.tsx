import { MembersList } from '../../../../../../features/teams/members-list';
import { Pager } from '../../../../../../features/teams/team-layout';
import {
  membersPage,
  pageNumber,
  teamDetail,
} from '../../../../../../features/teams/team-queries';

export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { teamId } = await params;
  const page = pageNumber((await searchParams).page);
  const [team, result] = await Promise.all([
    teamDetail(teamId),
    membersPage(teamId, page),
  ]);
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
