'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { FormNotice, textLink } from '../../components/ui/auth-button';
import { authRequest, errorMessage } from './auth-api';
import type { Session } from './contracts';

const formatSessionDate = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function SignOutButton() {
  const router = useRouter();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    setFailure(undefined);
    try {
      await authRequest('logout', 'POST', z.null());
      router.replace('/login');
      router.refresh();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <button
        type="button"
        className={textLink}
        disabled={busy}
        onClick={() => void signOut()}
      >
        Sign out
      </button>
      <FormNotice error={failure} />
    </div>
  );
}

export function SessionsPanel({ initial }: { initial: Session[] }) {
  const router = useRouter();
  const [sessions, setSessions] = useState(initial);
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function endSession(session?: Session) {
    setBusy(true);
    setFailure(undefined);
    try {
      if (session) {
        await authRequest('sessions/' + session.id, 'DELETE', z.null());
      } else {
        await authRequest('logout-all', 'POST', z.null());
      }
      if (!session || session.current) {
        router.replace('/login');
        router.refresh();
      } else {
        setSessions((current) => current.filter(({ id }) => id !== session.id));
      }
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <FormNotice error={failure} />
      {sessions.length === 0 && (
        <p className="text-sm text-slate-600">No active sessions.</p>
      )}
      <ul className="grid gap-2">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-slate-200 p-3"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {session.current ? 'Current device' : 'Other device'}
              </p>
              <p className="mt-1 text-xs break-words text-slate-600">
                {session.userAgent || 'Browser details unavailable'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Last active{' '}
                <time dateTime={session.lastActiveAt}>
                  {formatSessionDate.format(new Date(session.lastActiveAt))} UTC
                </time>
              </p>
            </div>
            {!session.current && (
              <button
                type="button"
                className={textLink}
                disabled={busy}
                onClick={() => void endSession(session)}
              >
                End session
              </button>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={textLink + ' justify-self-start'}
        disabled={busy}
        onClick={() => void endSession()}
      >
        Sign out on all devices
      </button>
    </div>
  );
}
