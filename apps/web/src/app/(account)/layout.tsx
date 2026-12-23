import { WorkspaceSession } from '../../features/auth/workspace-session';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { sidebarCookie } from '../../components/layout/sidebar-preference';
import { WorkspaceSidebar } from '../../components/layout/workspace-nav';
import { LiveUpdates } from '../../features/realtime/live-updates';

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const collapsed = (await cookies()).get(sidebarCookie)?.value === 'compact';
  return (
    <WorkspaceSession collapsed={collapsed}>
      <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-rows-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)]">
        <LiveUpdates />
        <WorkspaceSidebar initiallyCollapsed={collapsed} />
        <main
          id="main-content"
          tabIndex={-1}
          className="workspace-content mx-auto grid w-full min-w-0 max-w-4xl content-start gap-5 px-4 pt-5 pb-8 sm:px-6 sm:pt-8 lg:px-8 has-[[data-workspace-page]]:max-w-7xl"
        >
          {children}
        </main>
      </div>
    </WorkspaceSession>
  );
}
