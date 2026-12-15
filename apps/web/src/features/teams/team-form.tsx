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
import { teamInput, teamSchema, type Team } from './contracts';

export function TeamForm({ initial }: { initial?: Team }) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ error?: string; success?: string }>(
    {},
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof teamInput>>({
    resolver: zodResolver(teamInput),
    defaultValues: {
      name: initial?.name ?? '',
      description: initial?.description ?? '',
    },
  });
  const submit = handleSubmit(async (input) => {
    setNotice({});
    try {
      const saved = await apiRequest(
        initial ? '/api/teams/' + initial.id : '/api/teams',
        initial ? 'PATCH' : 'POST',
        teamSchema,
        input,
      );
      if (initial) setNotice({ success: 'Team settings saved.' });
      else router.push('/teams/' + saved.id);
      router.refresh();
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    }
  });

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="grid gap-4"
    >
      <FormNotice {...notice} />
      <FormField
        id="team-name"
        label="Team name"
        maxLength={80}
        {...register('name')}
        error={errors.name?.message}
      />
      <div className="grid gap-1.5">
        <label htmlFor="team-description" className="text-sm font-medium">
          Description{' '}
          <span className="font-normal text-slate-600">(optional)</span>
        </label>
        <textarea
          id="team-description"
          rows={3}
          maxLength={500}
          {...register('description')}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={
            errors.description ? 'team-description-error' : undefined
          }
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-cyan-800"
        />
        {errors.description && (
          <p id="team-description-error" className="text-sm text-red-800">
            {errors.description.message}
          </p>
        )}
      </div>
      <AuthButton disabled={isSubmitting} className="justify-self-start">
        {isSubmitting ? 'Saving…' : initial ? 'Save team' : 'Create team'}
      </AuthButton>
    </form>
  );
}

export function DeleteTeam({ team }: { team: Team }) {
  const router = useRouter();
  return (
    <ConfirmAction
      label="Delete team"
      details={`Delete ${team.name} and its projects, tasks, and invitations? This is permanent.`}
      action={async () => {
        await apiRequest('/api/teams/' + team.id, 'DELETE', z.null());
        router.replace('/teams');
        router.refresh();
      }}
    />
  );
}
