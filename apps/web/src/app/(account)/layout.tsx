import Link from 'next/link';
import type { ReactNode } from 'react';
import { textLink } from '../../components/ui/auth-button';
import { LiveUpdates } from '../../features/realtime/live-updates';
import { NotificationBell } from '../../features/notifications/notification-bell';
import { SignOutButton } from '../../features/auth/sessions-panel';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-5 py-8 has-[[data-board-page]]:max-w-[94rem] has-[[data-workspace-page]]:max-w-7xl sm:py-12">
      <LiveUpdates />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/dashboard"
          className="text-lg font-semibold tracking-tight"
        >
          TeamFlow
        </Link>
        <nav aria-label="Account" className="flex flex-wrap items-center gap-4">
          <Link href="/dashboard" className={textLink}>
            Dashboard
          </Link>
          <Link href="/calendar" className={textLink}>
            Calendar
          </Link>
          <Link href="/teams" className={textLink}>
            Teams
          </Link>
          <Link href="/profile" className={textLink}>
            Profile
          </Link>
          <Link href="/settings" className={textLink}>
            Settings
          </Link>
          <NotificationBell />
          <SignOutButton />
        </nav>
      </header>
      {children}
    </main>
  );
}
