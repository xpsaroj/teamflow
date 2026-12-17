'use client';

import {
  CalendarDays,
  LayoutDashboard,
  Settings,
  UserRound,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const pages = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/teams', label: 'Teams', icon: UsersRound },
  { href: '/profile', label: 'Profile', icon: UserRound },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const;

export function WorkspaceNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Workspace"
      className="min-w-0 border-b border-line bg-surface lg:col-start-1 lg:row-start-2 lg:border-r lg:border-b-0 lg:px-3 lg:py-5"
    >
      <ul className="grid grid-cols-5 gap-1 p-2 lg:grid-cols-1 lg:p-0">
        {pages.map(({ href, label, icon: Icon }) => {
          const exact = pathname === href;
          const selected = exact || pathname.startsWith(href + '/');
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={
                  exact ? 'page' : selected ? 'location' : undefined
                }
                className={
                  'flex min-h-11 flex-col items-center justify-center gap-1 rounded-md px-0.5 text-[11px] font-medium whitespace-nowrap sm:text-xs lg:min-h-10 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-sm ' +
                  (selected
                    ? 'bg-accent-soft text-accent'
                    : 'text-secondary hover:bg-muted hover:text-ink')
                }
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
