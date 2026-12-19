'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function SectionLink({
  href,
  exact,
  className,
  activeClassName,
  inactiveClassName,
  children,
}: {
  href: string;
  exact: boolean;
  className: string;
  activeClassName: string;
  inactiveClassName: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || (!exact && pathname.startsWith(href + '/'));

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={
        className + ' ' + (active ? activeClassName : inactiveClassName)
      }
    >
      {children}
    </Link>
  );
}
