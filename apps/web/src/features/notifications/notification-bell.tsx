'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiRequest } from '../auth/auth-api';
import { notificationReadEvent, unreadCountSchema } from './contracts';

export function NotificationBell({
  className,
  iconOnly = false,
  onNavigate,
}: {
  className: string;
  iconOnly?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    let request = 0;
    async function update() {
      const version = ++request;
      try {
        const result = await apiRequest(
          '/api/notifications/unread-count',
          'GET',
          unreadCountSchema,
        );
        if (active && version === request) setUnread(result.count);
      } catch {
        if (active && version === request) setUnread(0);
      }
    }
    function refresh() {
      void update();
    }
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener(notificationReadEvent, refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener(notificationReadEvent, refresh);
    };
  }, [pathname]);
  return (
    <Link
      href="/notifications"
      aria-label={
        unread
          ? 'Notifications, ' + String(unread) + ' unread'
          : 'Notifications'
      }
      aria-current={pathname === '/notifications' ? 'page' : undefined}
      className={className}
      onNavigate={onNavigate}
    >
      <Bell aria-hidden="true" size={20} />
      <span className={iconOnly ? 'sr-only' : undefined}>Notifications</span>
      {unread > 0 && (
        <span
          aria-hidden="true"
          className={
            'rounded-full px-1 text-center text-[10px] font-bold tabular-nums ' +
            (iconOnly
              ? 'absolute -top-0.5 -right-1 min-w-4 bg-ink leading-4 text-surface ring-2 ring-surface'
              : 'ml-auto min-w-5 bg-primary-hover py-0.5 text-on-primary')
          }
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
