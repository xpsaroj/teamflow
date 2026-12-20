'use client';

import {
  CalendarDays,
  CircleHelp,
  LayoutDashboard,
  Menu,
  Settings,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { SignOutButton } from '../../features/auth/sessions-panel';
import { NotificationBell } from '../../features/notifications/notification-bell';
import { ThemeControl } from '../../features/theme/theme-control';
import { Brand } from './brand';

const work = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/teams', label: 'Teams', icon: UsersRound },
] as const;

const account = [
  { href: '/profile', label: 'Profile', icon: UserRound },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/guide', label: 'Getting started', icon: CircleHelp },
] as const;

const navItem =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-secondary hover:bg-muted hover:text-ink aria-[current]:bg-primary aria-[current]:font-bold aria-[current]:text-on-primary';

function SidebarContents({ close }: { close?: () => void }) {
  const pathname = usePathname();

  const links = (pages: typeof work | typeof account) =>
    pages.map(({ href, label, icon: Icon }) => {
      const exact = pathname === href;
      return (
        <li key={href}>
          <Link
            href={href}
            onNavigate={close}
            aria-current={
              exact
                ? 'page'
                : pathname.startsWith(href + '/')
                  ? 'location'
                  : undefined
            }
            className={navItem}
          >
            <Icon size={18} aria-hidden="true" />
            {label}
          </Link>
        </li>
      );
    });

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto]">
      <div className="flex items-center justify-between gap-2 px-5 pt-6 pb-9">
        <Brand href="/dashboard" onNavigate={close} />
        {close && (
          <button
            type="button"
            aria-label="Close workspace menu"
            onClick={close}
            className="grid size-10 shrink-0 place-items-center rounded-lg text-secondary hover:bg-muted"
          >
            <X size={21} aria-hidden="true" />
          </button>
        )}
      </div>
      <nav
        aria-label="Workspace"
        className="grid content-start gap-6 overflow-y-auto overscroll-contain px-3 py-1"
      >
        <div>
          <p className="kicker mb-2 px-3">Workspace</p>
          <ul className="grid gap-1">
            {links(work)}
            <li>
              <NotificationBell className={navItem} onNavigate={close} />
            </li>
          </ul>
        </div>
        <div>
          <p className="kicker mb-2 px-3">Account</p>
          <ul className="grid gap-1">{links(account)}</ul>
        </div>
      </nav>
      <div className="grid gap-1 p-3">
        <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-1">
          <span className="text-sm font-medium text-secondary">Appearance</span>
          <ThemeControl compact />
        </div>
        <SignOutButton />
      </div>
    </div>
  );
}

export function WorkspaceSidebar() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) dialog.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
    };
  }, []);

  function close() {
    dialog.current?.close();
  }

  return (
    <>
      <aside
        aria-label="Workspace sidebar"
        className="hidden h-dvh self-start border-r border-line bg-surface lg:sticky lg:top-0 lg:block"
      >
        <SidebarContents />
      </aside>
      <div className="sticky top-0 z-20 flex min-h-15 items-center justify-between gap-2 bg-surface px-4 sm:px-6 lg:hidden">
        <Brand href="/dashboard" />
        <button
          type="button"
          aria-label="Workspace menu"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls="workspace-menu"
          onClick={() => {
            dialog.current?.showModal();
            setOpen(true);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-ink hover:bg-muted"
        >
          <Menu size={20} aria-hidden="true" /> Menu
        </button>
      </div>
      <dialog
        id="workspace-menu"
        ref={dialog}
        aria-label="Workspace menu"
        onClose={(event) => {
          // Nested confirmation dialogs also dispatch close events through React.
          if (event.target === event.currentTarget) setOpen(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(19rem,calc(100vw-2.5rem))] max-w-none bg-surface p-0 text-ink backdrop:bg-backdrop/55 lg:hidden"
      >
        {open && <SidebarContents close={close} />}
      </dialog>
    </>
  );
}
