'use client';

import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { RouteError } from '../../components/ui/route-error';
import {
  AuthRequestError,
  sessionChannel,
  sessionEnded,
  workspaceWrite,
} from './auth-api';
import { accountPath, withDestination } from './destinations';
import { invalidateWorkspace, profileQuery } from './queries';

export function WorkspaceSession({
  children,
  collapsed,
}: {
  children: ReactNode;
  collapsed: boolean;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 20_000, gcTime: 120_000, retry: false },
        },
      }),
  );
  const [closed, setClosed] = useState(false);
  const session = useQuery(
    {
      ...profileQuery,
      queryFn: async (context) => {
        const current = await profileQuery.queryFn(context);
        const previous = client.getQueryData<typeof current>(
          profileQuery.queryKey,
        );
        if (previous && previous.id !== current.id) {
          // Covers missed cross-tab messages, including a suspended browser tab.
          window.dispatchEvent(new Event(sessionChannel));
          window.location.reload();
        }
        return current;
      },
      enabled: typeof window !== 'undefined' && !closed,
      refetchOnWindowFocus: 'always',
    },
    client,
  );

  useEffect(() => {
    let leaving = false;
    function close() {
      leaving = true;
      channel?.close();
      setClosed(true);
      client.clear();
    }
    function expired() {
      if (leaving) return;
      close();
      window.location.replace(
        withDestination('/login', accountPath(window.location.pathname)),
      );
    }
    function reload() {
      if (leaving) return;
      close();
      window.location.reload();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) reload();
    }
    function write(event: Event) {
      if (event instanceof CustomEvent && typeof event.detail === 'string')
        invalidateWorkspace(client, event.detail);
    }

    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(sessionChannel)
        : null;
    if (channel) channel.onmessage = reload;
    window.addEventListener('pageshow', restore);
    window.addEventListener(sessionEnded, expired);
    window.addEventListener(sessionChannel, close);
    window.addEventListener(workspaceWrite, write);
    return () => {
      channel?.close();
      window.removeEventListener('pageshow', restore);
      window.removeEventListener(sessionEnded, expired);
      window.removeEventListener(sessionChannel, close);
      window.removeEventListener(workspaceWrite, write);
    };
  }, [client]);

  if (
    !closed &&
    session.error &&
    !(session.error instanceof AuthRequestError && session.error.status === 401)
  ) {
    return (
      <main className="mx-auto max-w-xl px-5 py-12">
        <RouteError retry={() => void session.refetch()} />
      </main>
    );
  }
  if (closed || !session.data || session.error) {
    return (
      <div className="flex min-h-dvh">
        <aside
          aria-label="Workspace sidebar"
          aria-busy="true"
          className={
            'hidden shrink-0 border-r border-line bg-surface p-4 lg:block ' +
            (collapsed ? 'w-18' : 'w-56')
          }
        >
          <div className="h-9 rounded-lg bg-muted" />
        </aside>
        <main
          className="mx-auto grid w-full max-w-5xl content-start gap-5 p-8"
          role="status"
          aria-label="Loading workspace"
        >
          <noscript>Enable JavaScript to open your workspace.</noscript>
          <div className="h-9 w-44 rounded-lg bg-strong" />
          <div className="h-52 rounded-xl bg-muted" />
        </main>
      </div>
    );
  }
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
