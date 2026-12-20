'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { FormNotice } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest } from '../auth/auth-api';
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
  const [notice, setNotice] = useState<{ error?: string; success?: string }>(
    {},
  );
  const path = '/api/teams/' + teamId + '/members/' + member.id;

  async function save() {
    setNotice({});
    await apiRequest(path, 'PATCH', z.null(), { role });
    setNotice({ success: 'Team role updated.' });
    router.refresh();
  }

  return (
    <li className="grid gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium break-words">{member.name}</h3>
          <p className="text-sm break-all text-quiet">{member.email}</p>
          <p className="mt-1 text-xs text-quiet">
            Joined {formatDate(member.joinedAt)}
          </p>
        </div>
        <span className="rounded bg-muted px-2 py-1 text-xs">
          {roleLabel[member.role]}
        </span>
      </div>
      {manageable && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs font-medium">
              Role for {member.name}
              <select
                className="form-control"
                value={role}
                onChange={(event) => {
                  setNotice({});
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
            <ConfirmAction
              intent="changeRole"
              label="Save role"
              confirmLabel="Change role"
              details={`Change ${member.name}’s role from ${roleLabel[member.role]} to ${roleLabel[role]}? Their team permissions will change immediately.`}
              disabled={role === member.role}
              action={save}
            />
          </div>
          <ConfirmAction
            intent="remove"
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
    return <p className="text-sm text-quiet">No members on this page.</p>;
  return (
    <ul className="divide-y divide-line">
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
