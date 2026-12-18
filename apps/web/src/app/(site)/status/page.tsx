import { Activity } from 'lucide-react';
import { connection } from 'next/server';

export const metadata = { title: 'Service status' };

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

export default async function StatusPage() {
  await connection();
  const available = await apiIsAvailable();
  return (
    <section className="mx-auto mt-5 max-w-3xl rounded-3xl bg-surface p-6 shadow-xs sm:p-9">
      <span className="mb-4 grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
        <Activity size={21} aria-hidden="true" />
      </span>
      <h1 className="text-4xl font-bold tracking-tight">Service status</h1>
      <p className="mt-3 leading-7 text-secondary">
        This page checks whether the workspace API and its database are
        responding.
      </p>
      <dl className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-subtle p-4">
        <dt className="font-semibold">Workspace API</dt>
        <dd
          className={
            'rounded-full px-3 py-1 text-sm font-semibold ' +
            (available
              ? 'bg-success-soft text-success'
              : 'bg-danger-soft text-danger')
          }
        >
          {available ? 'Operational' : 'Unavailable'}
        </dd>
      </dl>
    </section>
  );
}
