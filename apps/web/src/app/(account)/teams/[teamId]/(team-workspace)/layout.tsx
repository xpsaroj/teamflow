import type { ReactNode } from 'react';
import { TeamHeading } from '../../../../../features/teams/team-layout';
import { teamDetail } from '../../../../../features/teams/team-queries';

export default async function TeamLayout({
  params,
  children,
}: {
  params: Promise<{ teamId: string }>;
  children: ReactNode;
}) {
  const { teamId } = await params;
  const team = await teamDetail(teamId);
  return <TeamHeading team={team}>{children}</TeamHeading>;
}
