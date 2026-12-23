'use client';

import { use } from 'react';
import { useResources } from '../../../../../features/auth/queries';
import { formatDate } from '../../../../../features/teams/contracts';
import { teamDetail } from '../../../../../features/teams/team-queries';

export default function TeamPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = use(params);
  const [team] = useResources(teamDetail(teamId));
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="mb-3 text-base font-semibold">Overview</h2>
      {team.description && (
        <p className="text-sm whitespace-pre-wrap break-words text-secondary">
          {team.description}
        </p>
      )}
      <p className="mt-2 text-sm text-quiet">
        Created {formatDate(team.createdAt)}
      </p>
    </section>
  );
}
