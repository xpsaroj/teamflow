'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/guide', label: 'Getting started' },
];

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Site"
      className="col-span-2 row-start-2 flex w-fit flex-wrap items-center gap-x-1 rounded-full bg-muted p-1 lg:col-span-1 lg:col-start-2 lg:row-start-1"
    >
      {pages.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="inline-flex min-h-9 items-center rounded-full px-3 text-sm font-semibold text-secondary hover:text-accent aria-[current=page]:bg-surface aria-[current=page]:text-ink"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
