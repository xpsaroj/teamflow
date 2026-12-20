import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/brand';
import { siteWidth } from '../../components/layout/site-content';
import { SiteNav } from '../../components/layout/site-nav';
import { ThemeControl } from '../../features/theme/theme-control';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-site">
      <header>
        <div
          className={
            siteWidth +
            ' grid grid-cols-[1fr_auto] items-center gap-x-1 gap-y-2 sm:gap-x-3 py-3 md:grid-cols-[1fr_auto_1fr] md:py-5'
          }
        >
          <Brand />
          <SiteNav />
          <div className="col-start-2 row-start-1 flex items-center justify-end sm:gap-2 md:col-start-3">
            <ThemeControl compact />
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full bg-ink px-3 sm:px-5 text-sm font-bold whitespace-nowrap text-surface hover:bg-secondary"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className={siteWidth + ' min-w-0 flex-1'}
      >
        {children}
      </main>
      <footer className="mt-20 bg-subtle">
        <div
          className={
            siteWidth +
            ' flex flex-wrap items-start justify-between gap-7 py-8 sm:py-10'
          }
        >
          <div>
            <Brand />
            <p className="mt-3 text-sm text-secondary">
              Built for student teams.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-x-6 gap-y-3 py-2 text-sm font-semibold text-secondary"
          >
            <Link href="/playbooks" className="hover:text-accent">
              Project playbooks
            </Link>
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
        </div>
      </footer>
    </div>
  );
}
