import { formatDate } from '../../../../features/teams/contracts';
import { TeamHeading } from '../../../../features/teams/team-layout';
import { teamDetail } from '../../../../features/teams/team-queries';

export default async function TeamPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const team = await teamDetail(teamId);
  return (
    <TeamHeading team={team}>
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-base font-semibold">Overview</h2>
        {team.description && (
          <p className="text-sm whitespace-pre-wrap break-words text-slate-700">
            {team.description}
          </p>
        )}
        <p className="mt-2 text-sm text-slate-600">
          Created {formatDate(team.createdAt)}
        </p>
      </section>
    </TeamHeading>
  );
}
