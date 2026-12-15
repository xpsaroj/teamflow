'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest, errorMessage } from '../auth/auth-api';
import { formatDate, roleLabel, teamRole, type TeamMember } from './contracts';

function MemberRow({
  teamId,
  member,
  manageable,
}: {
  teamId: string;
  member: TeamMember;
  manageable: boolean;
}) {
  const router = useRouter();
  const [role, setRole] = useState(member.role);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error?: string; success?: string }>(
    {},
  );
  const path = '/api/teams/' + teamId + '/members/' + member.id;

  async function save() {
    setBusy(true);
    setNotice({});
    try {
      await apiRequest(path, 'PATCH', z.null(), { role });
      setNotice({ success: 'Team role updated.' });
      router.refresh();
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="grid gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium break-words">{member.name}</h3>
          <p className="text-sm break-all text-slate-600">{member.email}</p>
          <p className="mt-1 text-xs text-slate-600">
            Joined {formatDate(member.joinedAt)}
          </p>
        </div>
        <span className="rounded bg-slate-100 px-2 py-1 text-xs">
          {roleLabel[member.role]}
        </span>
      </div>
      {manageable && (
        <div className="flex flex-wrap items-end gap-3">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <label className="grid gap-1 text-xs font-medium">
              Role for {member.name}
              <select
                className="min-h-10 rounded-md border border-slate-300 bg-white px-2 text-sm"
                value={role}
                onChange={(event) => {
                  setRole(teamRole.parse(event.currentTarget.value));
                }}
              >
                {teamRole.options.map((option) => (
                  <option key={option} value={option}>
                    {roleLabel[option]}
                  </option>
                ))}
              </select>
            </label>
            <AuthButton disabled={busy || role === member.role}>
              {busy ? 'Saving…' : 'Save role'}
            </AuthButton>
          </form>
          <ConfirmAction
            label="Remove member"
            details={`Remove ${member.name} from this team and its projects?`}
            action={async () => {
              await apiRequest(path, 'DELETE', z.null());
              router.refresh();
            }}
          />
        </div>
      )}
      <FormNotice {...notice} />
    </li>
  );
}

export function MembersList({
  teamId,
  members,
  manageable,
}: {
  teamId: string;
  members: TeamMember[];
  manageable: boolean;
}) {
  if (!members.length)
    return <p className="text-sm text-slate-600">No members on this page.</p>;
  return (
    <ul className="divide-y divide-slate-200">
      {members.map((member) => (
        <MemberRow
          key={member.id}
          teamId={teamId}
          member={member}
          manageable={manageable}
        />
      ))}
    </ul>
  );
}
