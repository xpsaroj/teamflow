import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/brand';
import { WorkspaceNav } from '../../components/layout/workspace-nav';
import { SignOutButton } from '../../features/auth/sessions-panel';
import { NotificationBell } from '../../features/notifications/notification-bell';
import { LiveUpdates } from '../../features/realtime/live-updates';
import { ThemeControl } from '../../features/theme/theme-control';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_auto_1fr] lg:grid-cols-[12rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <LiveUpdates />
      <header className="relative z-10 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-surface px-4 py-3 sm:px-6 lg:col-span-2">
        <Brand href="/dashboard" />
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <ThemeControl compact />
          <NotificationBell />
          <SignOutButton />
        </div>
      </header>
      <WorkspaceNav />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto grid w-full min-w-0 max-w-4xl content-start gap-5 px-4 py-5 sm:px-6 sm:py-8 lg:col-start-2 lg:row-start-2 lg:px-8 has-[[data-board-page]]:max-w-[100rem] has-[[data-workspace-page]]:max-w-7xl"
      >
        {children}
      </main>
    </div>
  );
}
