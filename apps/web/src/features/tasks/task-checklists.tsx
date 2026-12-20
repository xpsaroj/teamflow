'use client';

import { controlStyle } from '../../components/ui/form-field';
import { ListChecks, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, type SubmitEvent } from 'react';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { apiRequest, errorMessage } from '../auth/auth-api';
import type { TaskDetail } from './contracts';

const created = z.object({ id: z.uuid() });

export function TaskChecklists({
  task,
  path,
}: {
  task: TaskDetail;
  path: string;
}) {
  return (
    <section className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <ListChecks size={18} aria-hidden="true" className="text-accent" />{' '}
        Checklists
      </h3>
      {task.checklists.length === 0 && (
        <p className="text-sm text-quiet">No checklists yet.</p>
      )}
      {task.checklists.map((list) => (
        <Checklist
          key={list.id}
          list={list}
          path={path + '/checklists/' + list.id}
          editable={task.canEdit}
        />
      ))}
      {task.canEdit && (
        <ChecklistTextForm
          path={path + '/checklists'}
          label="Checklist name"
          action="Add checklist"
        />
      )}
    </section>
  );
}

function Checklist({
  list,
  path,
  editable,
}: {
  list: TaskDetail['checklists'][number];
  path: string;
  editable: boolean;
}) {
  const router = useRouter();
  const completed = list.items.filter((item) => item.completed).length;
  return (
    <div className="grid gap-3 rounded-lg border border-line bg-subtle p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="min-w-0 font-medium break-words">{list.title}</h4>
        <span className="rounded-full bg-surface px-2.5 py-1 text-xs tabular-nums text-secondary">
          {completed} of {list.items.length} complete
        </span>
      </div>
      {list.items.length > 0 && (
        <ul className="grid gap-1">
          {list.items.map((item) => (
            <ChecklistItem
              key={item.id}
              item={item}
              path={path + '/items/' + item.id}
              editable={editable}
            />
          ))}
        </ul>
      )}
      {editable && (
        <>
          <ChecklistTextForm
            path={path + '/items'}
            label="New checklist item"
            action="Add item"
          />
          <div className="flex flex-wrap items-start gap-2">
            <details className="text-sm">
              <summary className="min-h-9 cursor-pointer py-2 font-semibold text-secondary hover:text-ink">
                Rename checklist
              </summary>
              <div className="mt-2">
                <ChecklistTextForm
                  path={path}
                  label="New checklist name"
                  action="Save name"
                  current={list.title}
                />
              </div>
            </details>
            <ConfirmAction
              intent="delete"
              compact
              label="Delete checklist"
              details={'Delete “' + list.title + '” and its items?'}
              action={async () => {
                await apiRequest('/api' + path, 'DELETE', z.null());
                router.refresh();
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

function ChecklistItem({
  item,
  path,
  editable,
}: {
  item: TaskDetail['checklists'][number]['items'][number];
  path: string;
  editable: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function change(completed: boolean) {
    setBusy(true);
    setError('');
    try {
      await apiRequest('/api' + path, 'PATCH', z.null(), { completed });
      router.refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="grid gap-2 rounded-md bg-surface px-3 py-2">
      <label className="flex min-w-0 items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          checked={item.completed}
          disabled={!editable || busy}
          onChange={(event) => void change(event.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
        <span
          className={
            'min-w-0 break-words ' +
            (item.completed ? 'text-quiet line-through' : '')
          }
        >
          {item.text}
        </span>
      </label>
      {editable && (
        <details className="pl-6 text-xs text-quiet">
          <summary className="w-fit cursor-pointer font-medium text-accent">
            Manage item
          </summary>
          <div className="mt-2 grid gap-2">
            <ChecklistTextForm
              path={path}
              label="Edit checklist item"
              action="Save item"
              current={item.text}
            />
            <ConfirmAction
              intent="delete"
              compact
              label="Delete item"
              details={'Remove “' + item.text + '” from this checklist?'}
              action={async () => {
                await apiRequest('/api' + path, 'DELETE', z.null());
                router.refresh();
              }}
            />
          </div>
        </details>
      )}
      <FormNotice error={error} />
    </li>
  );
}

function ChecklistTextForm({
  path,
  label,
  action,
  current,
}: {
  path: string;
  label: string;
  action: string;
  current?: string;
}) {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const editing = current !== undefined;
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = new FormData(form).get('text');
    setError('');
    setBusy(true);
    try {
      await apiRequest(
        '/api' + path,
        editing ? 'PATCH' : 'POST',
        editing ? z.null() : created,
        { text },
      );
      if (!editing) form.reset();
      router.refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          name="text"
          required
          maxLength={160}
          defaultValue={current}
          placeholder={label}
          className={controlStyle + ' min-w-32 flex-1'}
        />
        <AuthButton variant="secondary" disabled={busy} className="gap-1.5">
          {!editing && <Plus size={15} aria-hidden="true" />}{' '}
          {busy ? 'Saving…' : action}
        </AuthButton>
      </div>
      <FormNotice error={error} />
    </form>
  );
}
