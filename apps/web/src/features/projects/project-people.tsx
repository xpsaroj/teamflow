'use client';

import { UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest, errorMessage } from '../auth/auth-api';
import { roleLabel } from '../teams/contracts';
import { projectPath, type Project, type ProjectMember } from './contracts';
import { ProjectAvatar } from './project-visuals';

export function ProjectMemberRow({
  project,
  member,
}: {
  project: Project;
  member: ProjectMember;
}) {
  const router = useRouter();
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <ProjectAvatar member={member} />
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-semibold">{member.name}</p>
        <p className="break-all text-xs text-quiet">{member.email}</p>
      </div>
      <span className="rounded-md bg-muted px-2 py-1 text-xs text-secondary">
        {member.id === project.ownerId
          ? 'Project owner'
          : roleLabel[member.role]}
      </span>
      {project.canManage &&
        project.status !== 'ARCHIVED' &&
        member.id !== project.ownerId && (
          <ConfirmAction
            intent="remove"
            label="Remove member"
            details={
              'Remove ' +
              member.name +
              ' and their task assignments from this project?'
            }
            action={async () => {
              await apiRequest(
                '/api' +
                  projectPath(project.teamId, project.id) +
                  '/members/' +
                  member.id,
                'DELETE',
                z.null(),
              );
              router.refresh();
            }}
          />
        )}
    </li>
  );
}

export function AddProjectMember({
  project,
  member,
}: {
  project: Project;
  member: ProjectMember;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function add() {
    setError(undefined);
    setBusy(true);
    try {
      await apiRequest(
        '/api' +
          projectPath(project.teamId, project.id) +
          '/members/' +
          member.id,
        'POST',
        z.null(),
      );
      router.refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="grid gap-2 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <ProjectAvatar member={member} />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold">{member.name}</p>
          <p className="break-all text-xs text-quiet">{member.email}</p>
        </div>
        <AuthButton
          type="button"
          aria-label={'Add ' + member.name}
          disabled={busy}
          onClick={() => void add()}
          className="min-h-8 gap-1.5 px-2.5"
        >
          <UserPlus aria-hidden="true" size={15} /> {busy ? 'Adding…' : 'Add'}
        </AuthButton>
      </div>
      <FormNotice error={error} />
    </li>
  );
}
