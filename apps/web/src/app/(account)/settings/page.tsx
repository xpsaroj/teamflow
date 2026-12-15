import { PasswordForm } from '../../../features/auth/password-forms';
import { requireSessions } from '../../../features/auth/server-session';
import { SessionsPanel } from '../../../features/auth/sessions-panel';

export default async function SettingsPage() {
  const sessions = await requireSessions();
  return (
    <>
      <h1 className="text-xl font-semibold">Settings</h1>
      <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
        <h2 className="text-base font-semibold">Change password</h2>
        <PasswordForm mode="change" />
      </section>
      <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:p-7">
        <h2 className="text-base font-semibold">Active sessions</h2>
        <SessionsPanel initial={sessions} />
      </section>
    </>
  );
}
