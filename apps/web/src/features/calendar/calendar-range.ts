import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { z } from 'zod';

export type CalendarView = 'month' | 'week';
const week = { weekStartsOn: 1 } as const;

export function calendarKey(date: Date) {
  return format(date, 'yyyy-MM-dd');
}

export function calendarRange(value: unknown, view: CalendarView) {
  const today = new Date().toISOString().slice(0, 10);
  const valid = z.iso.date().safeParse(value).data;
  const selected = parseISO(
    valid && valid >= '1901-01-01' && valid <= '2099-12-31' ? valid : today,
  );
  const month = view === 'month';
  const first = startOfWeek(month ? startOfMonth(selected) : selected, week);
  const last = endOfWeek(month ? endOfMonth(selected) : selected, week);
  return {
    selected,
    today,
    first,
    last,
    days: eachDayOfInterval({ start: first, end: last }),
    from: calendarKey(first),
    to: calendarKey(addDays(last, 1)),
    previous: calendarKey(
      month ? addMonths(startOfMonth(selected), -1) : addWeeks(selected, -1),
    ),
    next: calendarKey(
      month ? addMonths(startOfMonth(selected), 1) : addWeeks(selected, 1),
    ),
    title: month
      ? format(selected, 'MMMM yyyy')
      : format(first, 'MMM d') + ' – ' + format(last, 'MMM d, yyyy'),
  };
}

export function calendarLink(
  view: CalendarView,
  date: string,
  projectId?: string,
) {
  const params = new URLSearchParams({ view, date });
  if (projectId) params.set('project', projectId);
  return '/calendar?' + params.toString();
}
