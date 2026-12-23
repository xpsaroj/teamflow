import { apiOrigin } from '../../../features/auth/endpoints';
import { Activity, CircleAlert, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { connection } from 'next/server';
import { SiteIntro } from '../../../components/layout/site-content';

export const metadata = { title: 'Service status' };

async function apiIsAvailable(): Promise<boolean> {
  try {
    const apiUrl = apiOrigin || process.env.API_URL || 'http://server:4000';
    const response = await fetch(new URL('/api/health/ready', apiUrl), {
      cache: 'no-store',
      signal: AbortSignal.timeout(2_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export default async function StatusPage() {
  await connection();
  const available = await apiIsAvailable();
  const checked = new Date();
  const StatusIcon = available ? CircleCheck : CircleAlert;

  return (
    <div className="mx-auto max-w-3xl">
      <SiteIntro title="Service status">
        <p>Check whether TeamFlow’s workspace API can reach the database.</p>
      </SiteIntro>
      <section
        aria-labelledby="status-checks"
        className="grid gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-7"
      >
        <h2
          id="status-checks"
          className="text-2xl font-extrabold tracking-tight"
        >
          Current availability
        </h2>
        <dl className="rounded-xl bg-subtle p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <dt className="flex items-center gap-2 font-extrabold">
              <Activity size={18} className="text-accent" aria-hidden="true" />{' '}
              Workspace API
            </dt>
            <dd
              className={
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-bold ' +
                (available
                  ? 'bg-success-soft text-success'
                  : 'bg-danger-soft text-danger')
              }
            >
              <StatusIcon size={16} aria-hidden="true" />{' '}
              {available ? 'Operational' : 'Unavailable'}
            </dd>
          </div>
        </dl>
        <p className="text-sm leading-6 text-secondary">
          Last checked{' '}
          <time dateTime={checked.toISOString()}>{checked.toUTCString()}</time>
        </p>
      </section>
      <nav
        aria-label="Status resources"
        className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-bold text-accent"
      >
        <form action="/status" method="get">
          <button className="min-h-11 rounded-lg bg-primary px-4 font-bold text-on-primary hover:bg-primary-hover">
            Check again
          </button>
        </form>
        <Link href="/guide" className="hover:underline">
          Read the setup guide
        </Link>
      </nav>
    </div>
  );
}
