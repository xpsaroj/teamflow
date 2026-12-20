import { Monitor } from 'lucide-react';
import { ThemeControl } from '../../../features/theme/theme-control';
import { PasswordForm } from '../../../features/auth/password-forms';
import { requireSessions } from '../../../features/auth/server-session';
import { SessionsPanel } from '../../../features/auth/sessions-panel';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const sessions = await requireSessions();
  return (
    <>
      <h1 className="workspace-title">Settings</h1>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-5 sm:p-7">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
            <Monitor size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-quiet">
              Choose a theme for this browser.
            </p>
          </div>
        </div>
        <ThemeControl />
      </section>
      <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-5 sm:p-7">
        <h2 className="text-base font-semibold">Change password</h2>
        <PasswordForm mode="change" />
      </section>
      <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-5 sm:p-7">
        <h2 className="text-base font-semibold">Active sessions</h2>
        <SessionsPanel initial={sessions} />
      </section>
    </>
  );
}
