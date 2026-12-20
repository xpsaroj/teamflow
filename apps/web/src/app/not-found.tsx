import { ArrowLeft, FileQuestion } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '../components/layout/brand';
import { primaryLink } from '../components/ui/auth-button';

export default function NotFound() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-dvh bg-site px-5 py-6 sm:px-10"
    >
      <div className="mx-auto grid max-w-5xl gap-12 sm:gap-20">
        <Brand />
        <section className="max-w-xl rounded-2xl border border-line bg-surface p-6 sm:p-9">
          <span className="mb-5 grid size-11 place-items-center rounded-lg bg-accent-soft text-accent">
            <FileQuestion size={22} aria-hidden="true" />
          </span>
          <h1 className="site-section-title">Page not found</h1>
          <p className="mt-3 max-w-sm leading-7 text-secondary">
            Check the link, or ask a teammate to confirm you have access to the
            project.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/" className={primaryLink + ' gap-2'}>
              <ArrowLeft size={16} aria-hidden="true" /> Back to home
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center text-sm font-bold text-accent hover:underline"
            >
              Go to dashboard
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
