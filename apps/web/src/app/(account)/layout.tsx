import type { ReactNode } from 'react';
import { WorkspaceSidebar } from '../../components/layout/workspace-nav';
import { LiveUpdates } from '../../features/realtime/live-updates';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-rows-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)]">
      <LiveUpdates />
      <WorkspaceSidebar />
      <main
        id="main-content"
        tabIndex={-1}
        className="workspace-content mx-auto grid w-full min-w-0 max-w-4xl content-start gap-5 px-4 pt-5 pb-8 sm:px-6 sm:pt-8 lg:px-8 has-[[data-workspace-page]]:max-w-7xl"
      >
        {children}
      </main>
    </div>
  );
}
