import { notFound } from 'next/navigation';
import { DeleteTeam, TeamForm } from '../../../../../features/teams/team-form';
import { TeamHeading } from '../../../../../features/teams/team-layout';
import { teamDetail } from '../../../../../features/teams/team-queries';

export default async function TeamSettingsPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const team = await teamDetail(teamId, '/settings');
  if (team.role !== 'ADMIN') notFound();
  return (
    <TeamHeading team={team} tab="settings">
      <section className="grid gap-4 rounded-lg border border-line bg-surface p-5">
        <h2 className="text-base font-semibold">Team settings</h2>
        <TeamForm initial={team} />
      </section>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-5">
        <p className="text-sm text-quiet">
          Permanently remove this team and its data.
        </p>
        <DeleteTeam team={team} />
      </section>
    </TeamHeading>
  );
}
