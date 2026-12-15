'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { FormField } from '../../components/ui/form-field';
import { apiRequest, errorMessage } from '../auth/auth-api';
import { emailField } from '../auth/contracts';
import {
  formatDate,
  invitationSchema,
  roleLabel,
  teamRole,
  type Invitation,
  type TeamRole,
} from '../teams/contracts';

const inputSchema = z.object({ email: emailField, role: teamRole });

export function InviteForm({
  teamId,
  actorRole,
}: {
  teamId: string;
  actorRole: TeamRole;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ error?: string; success?: string }>(
    {},
  );
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof inputSchema>>({
    resolver: zodResolver(inputSchema),
    defaultValues: { email: '', role: 'TEAM_MEMBER' },
  });

  const submit = handleSubmit(async (input) => {
    setNotice({});
    try {
      await apiRequest(
        '/api/teams/' + teamId + '/invitations',
        'POST',
        invitationSchema,
        input,
      );
      setNotice({ success: 'Invitation queued for email delivery.' });
      reset();
      router.refresh();
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    }
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <FormNotice {...notice} />
      <FormField
        id="invitation-email"
        label="Email address"
        type="email"
        maxLength={254}
        {...register('email')}
        error={errors.email?.message}
      />
      <label className="grid gap-1.5 text-sm font-medium">
        Invitation role
        <select
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          {...register('role')}
        >
          {teamRole.options
            .filter((role) => actorRole === 'ADMIN' || role === 'TEAM_MEMBER')
            .map((role) => (
              <option key={role} value={role}>
                {roleLabel[role]}
              </option>
            ))}
        </select>
      </label>
      <AuthButton disabled={isSubmitting} className="justify-self-start">
        {isSubmitting ? 'Creating…' : 'Send invitation'}
      </AuthButton>
    </form>
  );
}

const deliveryLabel = {
  queued: 'Email queued',
  sent: 'Email sent',
  failed: 'Email delivery failed',
};

export function InvitationsList({
  teamId,
  invitations,
}: {
  teamId: string;
  invitations: Invitation[];
}) {
  const router = useRouter();
  if (!invitations.length)
    return (
      <p className="text-sm text-slate-600">
        No pending invitations on this page.
      </p>
    );
  return (
    <ul className="divide-y divide-slate-200">
      {invitations.map((invitation) => (
        <li
          key={invitation.id}
          className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="font-medium break-all">{invitation.email}</p>
            <p className="text-sm text-slate-600">
              {roleLabel[invitation.role]} · Expires{' '}
              {formatDate(invitation.expiresAt)}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {deliveryLabel[invitation.delivery]}
            </p>
          </div>
          <ConfirmAction
            label="Revoke invitation"
            details={`Revoke the invitation sent to ${invitation.email}?`}
            action={async () => {
              await apiRequest(
                '/api/teams/' + teamId + '/invitations/' + invitation.id,
                'DELETE',
                z.null(),
              );
              router.refresh();
            }}
          />
        </li>
      ))}
    </ul>
  );
}
