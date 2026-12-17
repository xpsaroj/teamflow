'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Save, Tag } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, type SubmitEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { FormField, controlStyle } from '../../components/ui/form-field';
import { apiRequest, errorMessage } from '../auth/auth-api';
import {
  labelSchema,
  taskInput,
  taskPriority,
  taskPriorityNames,
  taskSchema,
  taskStatus,
  taskStatusNames,
  type Task,
  type TaskFormValues,
  type TaskLabel,
  type TaskPerson,
} from './contracts';
import { AssigneePicker } from './task-assignees';
import { TaskTag } from './task-visuals';

export function TaskEditor({
  path,
  projectPath,
  task,
  parentId,
  labels: initialLabels,
  members,
  hasMore,
}: {
  path: string;
  projectPath: string;
  task?: Task;
  parentId?: string;
  labels: TaskLabel[];
  members: TaskPerson[];
  hasMore: boolean;
}) {
  const router = useRouter();
  const statusId = useId();
  const priorityId = useId();
  const [labels, setLabels] = useState(initialLabels);
  const [people, setPeople] = useState(task?.assignees ?? []);
  const [failure, setFailure] = useState('');
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskInput),
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? 'BACKLOG',
      priority: task?.priority ?? 'MEDIUM',
      startDate: task?.startDate ?? '',
      dueDate: task?.dueDate ?? '',
      assigneeIds: task?.assignees.map(({ id }) => id) ?? [],
      labelIds: task?.labels.map(({ id }) => id) ?? [],
    },
  });
  const selectedLabels = useWatch({ control, name: 'labelIds' });
  const submit = handleSubmit(async (values) => {
    setFailure('');
    try {
      const saved = await apiRequest(
        '/api' + path + (task ? '/' + task.id : ''),
        task ? 'PATCH' : 'POST',
        taskSchema,
        {
          ...values,
          ...(parentId ? { parentTaskId: parentId } : {}),
          startDate: values.startDate || null,
          dueDate: values.dueDate || null,
        },
      );
      router.replace(path + '/' + saved.id);
      router.refresh();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  });
  return (
    <div className="grid gap-4">
      <form
        className="grid gap-5 rounded-xl border border-line bg-surface p-5"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <FormNotice error={failure} />
        <FormField
          id="task-title"
          label="Task title"
          maxLength={160}
          {...register('title')}
          error={errors.title?.message}
        />
        <div className="grid gap-2">
          <label htmlFor="task-description" className="text-sm font-medium">
            Description
          </label>
          <textarea
            id="task-description"
            rows={4}
            maxLength={8000}
            {...register('description')}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? 'task-description-error' : undefined
            }
            className={controlStyle}
          />
          {errors.description && (
            <p id="task-description-error" className="text-sm text-danger">
              {errors.description.message}
            </p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor={statusId} className="text-sm font-medium">
              Status
            </label>
            <select
              id={statusId}
              {...register('status')}
              className={controlStyle}
            >
              {taskStatus.options.map((status) => (
                <option key={status} value={status}>
                  {taskStatusNames[status]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={priorityId} className="text-sm font-medium">
              Priority
            </label>
            <select
              id={priorityId}
              {...register('priority')}
              className={controlStyle}
            >
              {taskPriority.options.map((priority) => (
                <option key={priority} value={priority}>
                  {taskPriorityNames[priority]}
                </option>
              ))}
            </select>
          </div>
          <FormField
            id="task-start-date"
            label="Start date"
            type="date"
            {...register('startDate')}
            error={errors.startDate?.message}
          />
          <FormField
            id="task-due-date"
            label="Due date"
            type="date"
            {...register('dueDate')}
            error={errors.dueDate?.message}
          />
        </div>
        <div className="grid gap-4 rounded-lg bg-subtle p-4 sm:grid-cols-2">
          <div className="min-w-0">
            <AssigneePicker
              path={projectPath}
              initial={members}
              selected={people}
              hasMore={hasMore}
              onChange={(person, checked) => {
                const updated = checked
                  ? [...people, person]
                  : people.filter(({ id }) => id !== person.id);
                setPeople(updated);
                setValue(
                  'assigneeIds',
                  updated.map(({ id }) => id),
                  { shouldValidate: true },
                );
              }}
            />
            <FormNotice error={errors.assigneeIds?.message} />
          </div>
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">Labels</legend>
            <div className="grid max-h-52 gap-1.5 overflow-auto">
              {labels.map((label) => (
                <label
                  key={label.id}
                  className="flex min-w-0 items-center gap-2"
                >
                  <input
                    type="checkbox"
                    checked={selectedLabels.includes(label.id)}
                    className="size-4 shrink-0 accent-primary"
                    onChange={(event) => {
                      setValue(
                        'labelIds',
                        event.target.checked
                          ? [...selectedLabels, label.id]
                          : selectedLabels.filter((id) => id !== label.id),
                        { shouldValidate: true },
                      );
                    }}
                  />
                  <TaskTag label={label} />
                </label>
              ))}
              {labels.length === 0 && (
                <p className="text-sm text-quiet">
                  Create a label below to organize this project’s tasks.
                </p>
              )}
            </div>
            <FormNotice error={errors.labelIds?.message} />
          </fieldset>
        </div>
        <AuthButton
          disabled={isSubmitting}
          className="justify-self-start gap-2"
        >
          <Save size={16} aria-hidden="true" />{' '}
          {isSubmitting ? 'Saving…' : task ? 'Save task' : 'Create task'}
        </AuthButton>
      </form>
      <TaskLabelCreator
        path={path}
        onCreate={(label) => {
          setLabels((current) => [...current, label]);
          if (selectedLabels.length < 30)
            setValue('labelIds', [...selectedLabels, label.id], {
              shouldValidate: true,
            });
        }}
      />
    </div>
  );
}

function TaskLabelCreator({
  path,
  onCreate,
}: {
  path: string;
  onCreate: (label: TaskLabel) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const label = await apiRequest(
        '/api' + path + '/labels',
        'POST',
        labelSchema,
        {
          name: data.get('name'),
          color: data.get('color'),
        },
      );
      onCreate(label);
      form.reset();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border border-line bg-surface px-5 py-4">
      <summary className="cursor-pointer text-sm font-semibold text-accent">
        Create a project label
      </summary>
      <form
        onSubmit={(event) => void submit(event)}
        className="mt-4 grid gap-3"
      >
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-medium">
            Label name
            <input
              className={controlStyle}
              name="name"
              required
              maxLength={48}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Color
            <input
              type="color"
              name="color"
              defaultValue="#0E7490"
              className="h-10 w-14 rounded-md border border-control bg-surface p-1"
            />
          </label>
          <AuthButton disabled={busy} className="gap-2">
            <Tag aria-hidden="true" size={15} />{' '}
            {busy ? 'Adding…' : 'Add label'}
          </AuthButton>
        </div>
        <FormNotice error={error} />
      </form>
    </details>
  );
}
