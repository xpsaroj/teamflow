'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [
  { href: '/playbooks', label: 'Playbooks' },
  { href: '/about', label: 'About' },
  { href: '/guide', label: 'Getting started' },
];

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Site"
      className="col-span-2 row-start-2 flex flex-wrap items-center justify-between sm:justify-center sm:gap-2 md:col-span-1 md:col-start-2 md:row-start-1"
    >
      {pages.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-bold text-secondary hover:text-accent aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-primary aria-[current=page]:decoration-4 aria-[current=page]:underline-offset-8 sm:px-3"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
