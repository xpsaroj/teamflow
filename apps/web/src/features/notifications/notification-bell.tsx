'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiRequest } from '../auth/auth-api';
import { notificationReadEvent, unreadCountSchema } from './contracts';

export function NotificationBell({
  className,
  onNavigate,
}: {
  className: string;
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
      <Bell aria-hidden="true" size={18} />
      <span>Notifications</span>
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="ml-auto min-w-5 rounded-full bg-primary-hover px-1 py-0.5 text-center text-[10px] font-semibold tabular-nums text-on-primary"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}
