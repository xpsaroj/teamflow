import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/brand';
import { ThemeControl } from '../../features/theme/theme-control';

export default function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl grid-rows-[auto_1fr] px-5 sm:px-8">
      <header className="flex items-center justify-between gap-3 py-4 sm:py-6">
        <Brand />
        <ThemeControl compact />
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-md content-center py-8 sm:py-14"
      >
        <section className="rounded-xl border border-line bg-surface p-6 shadow-sm sm:p-8">
          {children}
        </section>
      </main>
    </div>
  );
}
