'use client';

import { Monitor, Smartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { authRequest } from './auth-api';
import type { Session } from './contracts';

const formatSessionDate = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function SignOutButton({ iconOnly = false }: { iconOnly?: boolean }) {
  const router = useRouter();
  return (
    <ConfirmAction
      intent="signOut"
      label="Sign out"
      details="Sign out of this browser? Unsaved changes will be lost. Your other sessions will stay active."
      iconOnly={iconOnly}
      className={
        iconOnly
          ? 'size-11 p-0 hover:text-ink'
          : 'min-h-11 w-full justify-start gap-3 border-0 px-3 hover:text-ink [&>svg]:size-5'
      }
      action={async () => {
        await authRequest('logout', 'POST', z.null());
        router.replace('/login');
        router.refresh();
      }}
    />
  );
}

// Browser-reported hints help distinguish sessions. Only the server identifies the current one.
function deviceLabel(agent: string) {
  const browser = [
    [/Edg(e|A|iOS)?\//, 'Edge'],
    [/OPR\//, 'Opera'],
    [/Firefox|FxiOS/, 'Firefox'],
    [/Chrome|CriOS/, 'Chrome'],
    [/Safari/, 'Safari'],
  ] as const;
  const platforms = [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/Macintosh/, 'macOS'],
    [/CrOS/, 'ChromeOS'],
    [/Linux/, 'Linux'],
  ] as const;
  const name =
    browser.find(([pattern]) => pattern.test(agent))?.[1] ?? 'Browser';
  const platform = platforms.find(([pattern]) => pattern.test(agent))?.[1];
  return platform ? name + ' on ' + platform : name;
}

export function SessionsPanel({ initial }: { initial: Session[] }) {
  const router = useRouter();
  const [sessions, setSessions] = useState(() =>
    [...initial].sort((a, b) => Number(b.current) - Number(a.current)),
  );
  return (
    <div className="grid min-w-0 gap-5">
      {sessions.length === 0 && (
        <p className="text-sm text-quiet">No active sessions.</p>
      )}
      <ul className="grid min-w-0 gap-3">
        {sessions.map((session) => {
          const agent = session.userAgent ?? '';
          const Icon = /iPhone|iPad|Android|Mobile/.test(agent)
            ? Smartphone
            : Monitor;
          const device = deviceLabel(agent);
          const lastActive =
            formatSessionDate.format(new Date(session.lastActiveAt)) +
            '\u00a0UTC';
          return (
            <li
              key={session.id}
              className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-subtle p-4"
            >
              <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface text-secondary">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <div className="grid min-w-0 gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{device}</span>
                    {session.current && (
                      <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                        Current session
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-5 text-quiet">
                    Last active{' '}
                    <time dateTime={session.lastActiveAt}>{lastActive}</time>
                  </p>
                  {agent && (
                    <details className="min-w-0 text-xs text-quiet">
                      <summary className="w-fit py-1 font-medium hover:text-ink">
                        Browser details
                      </summary>
                      <p className="mt-1 leading-5 [overflow-wrap:anywhere]">
                        {agent}
                      </p>
                    </details>
                  )}
                </div>
              </div>
              {!session.current && (
                <ConfirmAction
                  intent="endSession"
                  label="End session"
                  details={`Sign out of ${device}, last active ${lastActive}? This browser will stay signed in.`}
                  action={async () => {
                    await authRequest(
                      'sessions/' + session.id,
                      'DELETE',
                      z.null(),
                    );
                    setSessions((current) =>
                      current.filter(({ id }) => id !== session.id),
                    );
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmAction
        intent="signOutAll"
        label="Sign out on all devices"
        confirmLabel="Sign out everywhere"
        details="This will end every session, including this one. You’ll need your password to sign back in."
        action={async () => {
          await authRequest('logout-all', 'POST', z.null());
          router.replace('/login');
          router.refresh();
        }}
      />
    </div>
  );
}
