'use client';

import { LogOut } from 'lucide-react';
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
    <div className="relative">
      <button
        type="button"
        aria-label="Sign out"
        className="inline-flex min-h-10 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-secondary hover:bg-muted disabled:opacity-60"
        disabled={busy}
        onClick={() => void signOut()}
      >
        <LogOut size={17} aria-hidden="true" />
        <span className="hidden sm:inline">
          {busy ? 'Signing out…' : 'Sign out'}
        </span>
      </button>
      {failure && (
        <div className="absolute top-full right-0 mt-2 w-56 shadow-sm">
          <FormNotice error={failure} />
        </div>
      )}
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
        <p className="text-sm text-quiet">No active sessions.</p>
      )}
      <ul className="grid gap-2">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-line p-3"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {session.current ? 'Current device' : 'Other device'}
              </p>
              <p className="mt-1 text-xs break-words text-quiet">
                {session.userAgent || 'Browser details unavailable'}
              </p>
              <p className="mt-1 text-xs text-quiet">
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
