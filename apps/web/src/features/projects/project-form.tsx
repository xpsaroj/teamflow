'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Archive, ArchiveRestore, Save, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { FormField } from '../../components/ui/form-field';
import { apiRequest, errorMessage } from '../auth/auth-api';
import {
  liveStatus,
  projectInput,
  projectPath,
  projectSchema,
  statusLabels,
  type Project,
} from './contracts';

export function ProjectForm({
  teamId,
  project,
}: {
  teamId: string;
  project?: Project;
}) {
  const router = useRouter();
  const statusId = useId();
  const [notice, setNotice] = useState<{ error?: string; success?: string }>(
    {},
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof projectInput>>({
    resolver: zodResolver(projectInput),
    defaultValues: {
      name: project?.name ?? '',
      description: project?.description ?? '',
      status:
        project && project.status !== 'ARCHIVED' ? project.status : 'PLANNING',
      startDate: project?.startDate ?? '',
      dueDate: project?.dueDate ?? '',
    },
  });
  const submit = handleSubmit(async (values) => {
    setNotice({});
    try {
      const saved = await apiRequest(
        '/api' + projectPath(teamId, project?.id),
        project ? 'PATCH' : 'POST',
        projectSchema,
        {
          ...values,
          startDate: values.startDate || null,
          dueDate: values.dueDate || null,
        },
      );
      if (project) setNotice({ success: 'Project saved.' });
      else router.push(projectPath(teamId, saved.id));
      router.refresh();
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    }
  });

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <FormNotice {...notice} />
      <FormField
        id="project-name"
        label="Project name"
        maxLength={120}
        {...register('name')}
        error={errors.name?.message}
      />
      <div className="grid gap-2">
        <label htmlFor="project-description" className="text-sm font-medium">
          Description{' '}
          <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <textarea
          id="project-description"
          rows={4}
          maxLength={2000}
          {...register('description')}
          aria-invalid={Boolean(errors.description)}
          className="rounded-lg border border-slate-300 p-3 text-sm focus-visible:outline-2 focus-visible:outline-cyan-800"
        />
        {errors.description && (
          <p className="text-sm text-red-800">{errors.description.message}</p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="project-start"
          type="date"
          label="Start date"
          {...register('startDate')}
          error={errors.startDate?.message}
        />
        <FormField
          id="project-due"
          type="date"
          label="Deadline"
          {...register('dueDate')}
          error={errors.dueDate?.message}
        />
      </div>
      <div className="grid max-w-xs gap-2">
        <label htmlFor={statusId} className="text-sm font-medium">
          Status
        </label>
        <select
          id={statusId}
          {...register('status')}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {liveStatus.options.map((status) => (
            <option key={status} value={status}>
              {statusLabels[status]}
            </option>
          ))}
        </select>
      </div>
      <AuthButton disabled={isSubmitting} className="justify-self-start gap-2">
        <Save aria-hidden="true" size={16} />
        {isSubmitting ? 'Saving…' : project ? 'Save project' : 'Create project'}
      </AuthButton>
    </form>
  );
}

export function ProjectActions({ project }: { project: Project }) {
  const router = useRouter();
  const archived = project.status === 'ARCHIVED';
  const path = projectPath(project.teamId, project.id);
  const Icon = archived ? ArchiveRestore : Archive;
  return (
    <section
      className="grid divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-5"
      aria-label="Project lifecycle"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Icon aria-hidden="true" size={18} />
          </span>
          <div>
            <h2 className="font-medium">{archived ? 'Restore' : 'Archive'}</h2>
            <p className="text-sm text-slate-600">
              {archived
                ? 'Return this project to its previous status.'
                : 'Move this project out of the current list.'}
            </p>
          </div>
        </div>
        <ConfirmAction
          label={archived ? 'Restore project' : 'Archive project'}
          details={
            archived
              ? 'Restore this project so your team can work on it again?'
              : 'Archive this project? Its details and task progress will remain available.'
          }
          action={async () => {
            await apiRequest(
              '/api' + path + (archived ? '/restore' : '/archive'),
              'POST',
              z.null(),
            );
            router.refresh();
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-red-50 text-red-700">
            <Trash2 aria-hidden="true" size={18} />
          </span>
          <div>
            <h2 className="font-medium">Delete</h2>
            <p className="text-sm text-slate-600">
              Permanently remove this project and its task data.
            </p>
          </div>
        </div>
        <ConfirmAction
          label="Delete project"
          details={'Permanently delete ' + project.name + ' and its tasks?'}
          action={async () => {
            await apiRequest('/api' + path, 'DELETE', z.null());
            router.replace(projectPath(project.teamId));
            router.refresh();
          }}
        />
      </div>
    </section>
  );
}
