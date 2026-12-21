'use client';

import {
  CalendarDays,
  CircleHelp,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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
import { saveSidebarPreference } from './sidebar-preference';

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
  'relative flex min-h-11 w-full items-center rounded-lg text-sm font-semibold text-secondary hover:bg-muted hover:text-ink aria-[current]:bg-primary aria-[current]:font-bold aria-[current]:text-on-primary';

type SidebarProps =
  | { close: () => void; collapsed?: never; toggle?: never }
  | { close?: never; collapsed: boolean; toggle: () => void };

function SidebarContents({ close, collapsed = false, toggle }: SidebarProps) {
  const pathname = usePathname();
  const itemClass = navItem + ' gap-3 px-3 [&>svg]:shrink-0';
  // Keep the same row heights and icon positions when only the labels disappear.
  const groupLabel =
    'kicker mb-2 px-3' + (collapsed ? ' invisible h-4 overflow-hidden' : '');
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  const links = (pages: typeof work | typeof account) =>
    pages.map(({ href, label, icon: Icon }) => {
      const exact = pathname === href;
      return (
        <li key={href} data-sidebar-hint={label}>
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
            className={itemClass}
          >
            <Icon size={20} aria-hidden="true" />
            <span className={collapsed ? 'sr-only' : undefined}>{label}</span>
          </Link>
        </li>
      );
    });

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto]">
      <div className="relative flex h-22 items-center justify-between gap-1 px-4.5 pb-2 [@media(max-height:38rem)]:h-16 [@media(max-height:38rem)]:pb-0">
        <Brand href="/dashboard" onNavigate={close} iconOnly={collapsed} />
        {toggle && (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls="desktop-navigation"
            aria-label={toggleLabel}
            title={toggleLabel}
            onClick={toggle}
            className={
              'grid shrink-0 place-items-center text-quiet hover:bg-muted hover:text-ink ' +
              (collapsed
                ? 'absolute -right-4 size-8 rounded-full border border-line bg-surface shadow-xs'
                : 'size-10 rounded-lg')
            }
          >
            <ToggleIcon aria-hidden="true" size={19} />
          </button>
        )}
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
        id={toggle ? 'desktop-navigation' : undefined}
        className={
          'grid min-h-0 content-start gap-6 overflow-x-hidden overflow-y-auto overscroll-contain py-1 pl-3.5 [scrollbar-width:thin] [@media(max-height:38rem)]:gap-3 ' +
          (collapsed ? 'grid-cols-[2.75rem] pr-1' : 'grid-cols-1 pr-3')
        }
      >
        <div>
          <p className={groupLabel}>Workspace</p>
          <ul className="grid gap-1">
            {links(work)}
            <li data-sidebar-hint="Notifications">
              <NotificationBell
                iconOnly={collapsed}
                className={itemClass}
                onNavigate={close}
              />
            </li>
          </ul>
        </div>
        <div>
          <p className={groupLabel}>Account</p>
          <ul className="grid gap-1">{links(account)}</ul>
        </div>
      </nav>
      <div
        className={
          'grid gap-1 py-3 pl-3.5 ' +
          (collapsed ? 'grid-cols-[2.75rem]' : 'pr-3')
        }
      >
        <div
          data-sidebar-hint="Appearance"
          className="flex h-12 min-w-0 items-center"
        >
          <ThemeControl sidebar={collapsed ? 'collapsed' : 'expanded'} />
        </div>
        <div data-sidebar-hint="Sign out">
          <SignOutButton iconOnly={collapsed} />
        </div>
      </div>
    </div>
  );
}

export function WorkspaceSidebar({
  initiallyCollapsed,
}: {
  initiallyCollapsed: boolean;
}) {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed);
  const [hint, setHint] = useState<{ label: string; top: number } | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  const desktopSidebar = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  function hideHint() {
    setHint(null);
  }

  function toggle() {
    hideHint();
    setCollapsed(!collapsed);
    saveSidebarPreference(!collapsed);
  }

  function showHint(target: EventTarget) {
    if (!(target instanceof Element)) return;
    const item = target.closest<HTMLElement>('[data-sidebar-hint]');
    const label = item?.dataset.sidebarHint;
    if (!item || !label || target.closest('dialog')) {
      setHint(null);
      return;
    }
    const bounds = item.getBoundingClientRect();
    const top = bounds.top + bounds.height / 2;
    const viewport = item.closest('nav')?.getBoundingClientRect();
    if (viewport && (top < viewport.top || top > viewport.bottom)) {
      hideHint();
      return;
    }
    setHint((previous) =>
      previous?.label === label && previous.top === top
        ? previous
        : { label, top },
    );
  }

  function repositionHint() {
    const sidebar = desktopSidebar.current;
    const target =
      sidebar?.querySelector('[data-sidebar-hint]:focus-within') ??
      sidebar?.querySelector('[data-sidebar-hint]:hover');
    if (target && !sidebar?.querySelector('dialog[open]')) showHint(target);
    else hideHint();
  }

  useEffect(() => {
    if (!collapsed) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hideHint();
    };
    document.addEventListener('keydown', dismiss);
    window.addEventListener('resize', repositionHint);
    return () => {
      document.removeEventListener('keydown', dismiss);
      window.removeEventListener('resize', repositionHint);
    };
  }, [collapsed]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const onBreakpoint = (event: MediaQueryListEvent) => {
      const hiddenSidebar = event.matches
        ? dialog.current
        : desktopSidebar.current;
      hiddenSidebar?.querySelector<HTMLDialogElement>('dialog[open]')?.close();
      if (event.matches) dialog.current?.close();
    };
    desktop.addEventListener('change', onBreakpoint);
    return () => {
      desktop.removeEventListener('change', onBreakpoint);
    };
  }, []);

  function close() {
    dialog.current?.close();
  }

  return (
    <>
      <aside
        ref={desktopSidebar}
        aria-label="Workspace sidebar"
        className={
          'hidden h-dvh self-start border-r border-line bg-surface lg:sticky lg:top-0 lg:z-30 lg:block ' +
          (collapsed ? 'w-18' : 'w-56')
        }
        onMouseOver={(event) => {
          if (collapsed) showHint(event.target);
        }}
        onMouseLeave={hideHint}
        onFocus={(event) => {
          if (collapsed) showHint(event.target);
        }}
        onBlur={hideHint}
        onClick={hideHint}
        onScrollCapture={collapsed ? repositionHint : undefined}
      >
        <SidebarContents collapsed={collapsed} toggle={toggle} />
        {collapsed && hint && (
          <span
            aria-hidden="true"
            data-sidebar-tooltip
            className="pointer-events-none absolute left-full ml-2 -translate-y-1/2 rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-surface shadow-sm"
            style={{ top: hint.top }}
          >
            {hint.label}
          </span>
        )}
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
