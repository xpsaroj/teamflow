import { ArrowLeft, FolderPlus } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { textLink } from '../../../../../../components/ui/auth-button';
import { projectPath } from '../../../../../../features/projects/contracts';
import { ProjectForm } from '../../../../../../features/projects/project-form';
import { teamDetail } from '../../../../../../features/teams/team-queries';

export default async function NewProjectPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const team = await teamDetail(teamId, '/projects/new');
  if (team.role === 'TEAM_MEMBER') notFound();
  return (
    <section className="grid gap-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <Link
        href={projectPath(teamId)}
        className={textLink + ' inline-flex w-fit items-center gap-2'}
      >
        <ArrowLeft aria-hidden="true" size={16} /> Projects
      </Link>
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-lg bg-cyan-100 text-cyan-900">
          <FolderPlus aria-hidden="true" size={22} />
        </span>
        <div>
          <h1 className="text-xl font-semibold">New project</h1>
          <p className="text-sm text-slate-600">{team.name}</p>
        </div>
      </div>
      <ProjectForm teamId={teamId} />
    </section>
  );
}
