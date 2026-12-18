import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/brand';
import { SiteNav } from '../../components/layout/site-nav';
import { ThemeControl } from '../../features/theme/theme-control';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[82rem] flex-col px-5 sm:px-9 lg:px-12">
      <header className="grid grid-cols-[1fr_auto] items-center gap-3 py-4 sm:gap-5 sm:py-6 lg:grid-cols-[1fr_auto_1fr]">
        <div className="col-start-1 row-start-1">
          <Brand />
        </div>
        <SiteNav />
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 sm:gap-3 lg:col-start-3">
          <ThemeControl compact />
          <Link
            href="/login"
            className="inline-flex min-h-10 items-center rounded-full bg-surface px-4 text-sm font-semibold whitespace-nowrap shadow-xs hover:bg-muted"
          >
            Sign in
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
        {children}
      </main>
      <footer className="mt-12 flex flex-wrap items-center justify-between gap-5 py-8 sm:mt-20">
        <Brand />
        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-secondary"
        >
          <Link href="/about" className="hover:text-accent">
            About
          </Link>
          <Link href="/guide" className="hover:text-accent">
            Getting started
          </Link>
          <Link href="/status" className="hover:text-accent">
            Service status
          </Link>
        </nav>
      </footer>
    </div>
  );
}
