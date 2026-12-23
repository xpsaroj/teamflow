'use client';

import { use } from 'react';
import { useResources } from '../../../../../features/auth/queries';
import type { ReactNode } from 'react';
import { TeamHeading } from '../../../../../features/teams/team-layout';
import { teamDetail } from '../../../../../features/teams/team-queries';

export default function TeamLayout({
  params,
  children,
}: {
  params: Promise<{ teamId: string }>;
  children: ReactNode;
}) {
  const { teamId } = use(params);
  const [team] = useResources(teamDetail(teamId));
  return <TeamHeading team={team}>{children}</TeamHeading>;
}
