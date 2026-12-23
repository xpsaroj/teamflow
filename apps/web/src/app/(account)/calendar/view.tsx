'use client';

import { use } from 'react';
import { useResources, resource } from '../../../features/auth/queries';
import { z } from 'zod';
import {
  calendarKey,
  calendarRange,
} from '../../../features/calendar/calendar-range';
import { CalendarView } from '../../../features/calendar/calendar-view';
import { calendarSchema } from '../../../features/calendar/contracts';
import { pageNumber } from '../../../features/teams/team-queries';

export default function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string | string[];
    date?: string | string[];
    project?: string | string[];
    page?: string | string[];
  }>;
}) {
  const query = use(searchParams);
  const view = query.view === 'week' ? 'week' : 'month';
  const range = calendarRange(query.date, view);
  const projectId = z.uuid().safeParse(query.project).data;
  const params = new URLSearchParams({
    from: range.from,
    to: range.to,
    date: calendarKey(range.selected),
    page: String(pageNumber(query.page)),
  });
  if (projectId) params.set('projectId', projectId);
  const [result] = useResources(
    resource('/api/calendar?' + params.toString(), calendarSchema),
  );
  return (
    <CalendarView
      range={range}
      view={view}
      result={result}
      projectId={projectId}
    />
  );
}
