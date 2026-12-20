'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function SectionLink({
  href,
  exact,
  children,
}: {
  href: string;
  exact: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || (!exact && pathname.startsWith(href + '/'));

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-[.8125rem] font-semibold whitespace-nowrap text-secondary -outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus aria-[current=page]:bg-ink aria-[current=page]:text-surface sm:px-3 sm:text-sm"
    >
      {children}
    </Link>
  );
}
