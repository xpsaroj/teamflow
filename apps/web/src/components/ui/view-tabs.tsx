'use client';
import * as Tabs from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export function ViewTabs({
  label,
  views,
  compact = false,
}: {
  label: string;
  views: { title: string; panel: ReactNode }[];
  compact?: boolean;
}) {
  return (
    <Tabs.Root defaultValue={views[0]?.title} className="min-w-0">
      <Tabs.List
        aria-label={label}
        className={
          'flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-subtle p-1 ' +
          (compact ? 'mb-5' : 'mb-8')
        }
      >
        {views.map(({ title }) => (
          <Tabs.Trigger
            key={title}
            value={title}
            className={
              'rounded-lg font-bold text-secondary hover:bg-muted data-[state=active]:bg-ink data-[state=active]:text-surface ' +
              (compact
                ? 'min-h-9 px-4 text-xs'
                : 'min-h-11 px-1.5 min-[360px]:px-2 text-xs sm:px-5 sm:text-sm')
            }
          >
            {title}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {views.map(({ title, panel }) => (
        <Tabs.Content key={title} value={title} className="rounded-lg">
          {panel}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
