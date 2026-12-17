'use client';

import { controlStyle } from '../../components/ui/form-field';
import { useState } from 'react';
import { z } from 'zod';
import { AuthButton, FormNotice } from '../../components/ui/auth-button';
import { apiRequest, errorMessage } from '../auth/auth-api';
import { projectMemberSchema } from '../projects/contracts';
import { TaskAvatar } from './task-visuals';
import type { TaskPerson } from './contracts';

const payload = z.array(projectMemberSchema);

function useAssigneePages(
  path: string,
  initial: TaskPerson[],
  hasMore: boolean,
  pageSize: number,
) {
  const [people, setPeople] = useState(initial);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(hasMore);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load() {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(
        '/api' +
          path +
          '/members?page=' +
          String(page + 1) +
          '&limit=' +
          String(pageSize),
        'GET',
        payload,
      );
      setPeople((current) => [
        ...new Map(
          [...current, ...result].map((person) => [person.id, person]),
        ).values(),
      ]);
      setPage(page + 1);
      setMore(result.length === pageSize);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return { people, more, busy, error, load };
}

export function AssigneeFilter({
  path,
  initial,
  value,
  hasMore,
}: {
  path: string;
  initial: TaskPerson[];
  value?: string;
  hasMore: boolean;
}) {
  const data = useAssigneePages(path, initial, hasMore, 100);
  return (
    <div className="grid gap-1.5">
      <label
        htmlFor="task-filter-assignee"
        className="self-start text-xs font-medium"
      >
        Assignee
      </label>
      <select
        id="task-filter-assignee"
        name="assignee"
        defaultValue={value ?? ''}
        className={controlStyle}
      >
        <option value="">Anyone</option>
        {value && !data.people.some(({ id }) => id === value) && (
          <option value={value}>Selected assignee</option>
        )}
        {data.people.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
      {data.more && <LoadMembers busy={data.busy} load={data.load} />}
      <FormNotice error={data.error} />
    </div>
  );
}

export function AssigneePicker({
  path,
  initial,
  selected,
  hasMore,
  onChange,
}: {
  path: string;
  initial: TaskPerson[];
  selected: TaskPerson[];
  hasMore: boolean;
  onChange: (person: TaskPerson, checked: boolean) => void;
}) {
  const data = useAssigneePages(path, initial, hasMore, 20);
  const [search, setSearch] = useState('');
  const selectedIds = new Set(selected.map(({ id }) => id));
  const choices = [
    ...new Map(
      [...selected, ...data.people].map((person) => [person.id, person]),
    ).values(),
  ];
  const visible = choices.filter(({ name }) =>
    name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-2 text-sm font-semibold">
        Assignees{' '}
        <span className="ml-1 font-normal text-quiet">
          {selected.length} selected
        </span>
      </legend>
      <input
        aria-label="Find loaded project members"
        placeholder="Find project members"
        type="search"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
        className={controlStyle}
      />
      <div className="grid max-h-44 gap-1 overflow-auto rounded-md border border-line bg-surface p-2">
        {visible.map((person) => (
          <label
            key={person.id}
            className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-subtle"
          >
            <input
              type="checkbox"
              checked={selectedIds.has(person.id)}
              onChange={(event) => {
                onChange(person, event.target.checked);
              }}
              className="size-4 shrink-0 accent-primary"
            />
            <TaskAvatar person={person} />
            <span className="min-w-0 break-words">{person.name}</span>
          </label>
        ))}
        {visible.length === 0 && (
          <p className="p-2 text-sm text-quiet">No matching members loaded.</p>
        )}
      </div>
      {data.more && <LoadMembers busy={data.busy} load={data.load} />}
      <FormNotice error={data.error} />
    </fieldset>
  );
}

function LoadMembers({
  busy,
  load,
}: {
  busy: boolean;
  load: () => Promise<void>;
}) {
  return (
    <AuthButton
      type="button"
      className="justify-self-start"
      disabled={busy}
      onClick={() => void load()}
    >
      {busy ? 'Loading…' : 'Load more members'}
    </AuthButton>
  );
}
