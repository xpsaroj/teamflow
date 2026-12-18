import type { ReactNode } from 'react';

export default function ProjectLayout({ children }: { children: ReactNode }) {
  return (
    <div data-workspace-page className="@container min-w-0">
      {children}
    </div>
  );
}
