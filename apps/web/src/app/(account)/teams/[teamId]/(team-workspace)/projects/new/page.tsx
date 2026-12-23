'use client';

import { use } from 'react';
import { useResources } from '../../../../../../../features/auth/queries';
import { FolderPlus } from 'lucide-react';
import { notFound } from 'next/navigation';
import { ProjectForm } from '../../../../../../../features/projects/project-form';
import { teamDetail } from '../../../../../../../features/teams/team-queries';

export default function NewProjectPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = use(params);
  const [team] = useResources(teamDetail(teamId));
  if (team.role === 'TEAM_MEMBER') notFound();
  return (
    <section className="grid gap-6 rounded-xl border border-line bg-surface p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-lg bg-accent-soft text-accent">
          <FolderPlus aria-hidden="true" size={22} />
        </span>
        <h2 className="text-xl font-semibold">New project</h2>
      </div>
      <ProjectForm teamId={teamId} />
    </section>
  );
}
