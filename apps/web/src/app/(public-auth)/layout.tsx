import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-10">
      <Link
        href="/"
        className="mb-6 w-fit text-lg font-semibold tracking-tight text-slate-800"
      >
        TeamFlow
      </Link>
      <section className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        {children}
      </section>
    </main>
  );
}
