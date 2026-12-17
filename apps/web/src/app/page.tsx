import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  PanelsTopLeft,
} from 'lucide-react';
import Link from 'next/link';
import { connection } from 'next/server';
import { Brand } from '../components/layout/brand';
import { primaryLink, textLink } from '../components/ui/auth-button';
import { ThemeControl } from '../features/theme/theme-control';

const capabilities = [
  {
    icon: PanelsTopLeft,
    title: 'Task boards',
    detail: 'Assign work and see what’s ready, in progress, or done.',
  },
  {
    icon: CalendarDays,
    title: 'Shared deadlines',
    detail: 'Plan across projects with weekly and monthly calendars.',
  },
  {
    icon: ChartNoAxesCombined,
    title: 'Project progress',
    detail: 'Review upcoming work and team activity from one dashboard.',
  },
];

async function apiIsAvailable(): Promise<boolean> {
  try {
    const apiUrl = process.env.API_URL ?? 'http://server:4000';
    const response = await fetch(new URL('/api/health/ready', apiUrl), {
      cache: 'no-store',
      signal: AbortSignal.timeout(2_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export default async function Home() {
  await connection();
  const available = await apiIsAvailable();
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex items-center justify-between gap-3 py-4 sm:py-6">
        <Brand />
        <ThemeControl compact />
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="grid items-center gap-8 pt-8 pb-12 md:grid-cols-[1.05fr_1fr] md:gap-12 md:py-20"
      >
        <div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            TeamFlow
          </h1>
          <p className="mt-3 max-w-md text-lg leading-relaxed text-secondary">
            Manage projects, assignments, and deadlines with your student team.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link href="/login" className={primaryLink + ' gap-2'}>
              Sign in <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/register" className={textLink}>
              Create an account
            </Link>
          </div>
          <dl className="mt-7 flex w-fit items-center gap-3 rounded-md border border-line bg-surface px-3 py-2 text-sm">
            <dt className="font-medium text-secondary">API status</dt>
            <dd className={available ? 'text-success' : 'text-danger'}>
              {available ? 'Operational' : 'Unavailable'}
            </dd>
          </dl>
        </div>
        <ul
          aria-label="Workspace features"
          className="grid gap-3 rounded-xl bg-brand p-4 text-brand-ink sm:p-6"
        >
          {capabilities.map(({ icon: Icon, title, detail }) => (
            <li
              key={title}
              className="flex items-center gap-3 rounded-lg border border-brand-ink/20 p-3 sm:p-4"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-ink/10">
                <Icon size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold">{title}</h2>
                <p className="mt-1 text-sm text-brand-muted">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
