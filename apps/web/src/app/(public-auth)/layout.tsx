import { ArrowRight, Sprout } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/brand';
import { ThemeControl } from '../../features/theme/theme-control';

export default function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-dvh max-w-6xl grid-rows-[auto_1fr] px-5 sm:px-9">
      <header className="flex items-center justify-between gap-3 py-4 sm:py-7">
        <Brand />
        <ThemeControl compact />
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-md content-center py-8 sm:py-14 lg:max-w-none lg:grid-cols-[1.15fr_0.85fr] lg:gap-6"
      >
        <aside className="hidden content-center justify-items-start gap-5 rounded-3xl bg-subtle p-10 lg:grid">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary text-on-primary">
            <Sprout size={26} aria-hidden="true" />
          </span>
          <p className="max-w-md text-4xl leading-tight font-bold tracking-tight">
            New to TeamFlow?
          </p>
          <Link
            href="/guide"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-bold text-accent"
          >
            Read the setup guide <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
        <section className="self-center rounded-3xl bg-surface p-6 shadow-sm sm:p-8">
          {children}
        </section>
      </main>
    </div>
  );
}
