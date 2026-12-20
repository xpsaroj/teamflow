import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { primaryLink } from '../ui/auth-button';

export const siteWidth = 'mx-auto w-full max-w-[76rem] px-5 sm:px-8 lg:px-10';

export function SiteIntro({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="max-w-3xl py-10 sm:py-16">
      <h1 className="site-title">{title}</h1>
      <div className="mt-4 max-w-xl text-base leading-7 text-secondary sm:mt-5 sm:text-lg sm:leading-8">
        {children}
      </div>
    </header>
  );
}

export function SiteCTA({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-ink text-surface p-7 sm:p-12">
      <div className="max-w-lg">
        <h2 className="site-section-title">{title}</h2>
        <p className="mt-3 leading-7 text-surface/80">{children}</p>
      </div>
      <Link
        href="/register"
        className={primaryLink + ' min-h-12 gap-2 px-6 rounded-full!'}
      >
        Create an account <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </section>
  );
}
