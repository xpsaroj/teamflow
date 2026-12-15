import { connection } from 'next/server';
import Link from 'next/link';
import { primaryLink, textLink } from '../components/ui/auth-button';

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
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">TeamFlow</h1>
      <p className="mt-3 text-slate-600">
        Project and task management for student teams.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Link href="/login" className={primaryLink}>
          Sign in
        </Link>
        <Link href="/register" className={textLink}>
          Create an account
        </Link>
      </div>
      <dl className="mt-8 flex max-w-sm items-center justify-between gap-4 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm">
        <dt className="font-medium">API status</dt>
        <dd className={available ? 'text-emerald-800' : 'text-red-800'}>
          {available ? 'Operational' : 'Unavailable'}
        </dd>
      </dl>
    </main>
  );
}
