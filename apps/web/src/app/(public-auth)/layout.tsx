import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '../../components/layout/brand';
import { ThemeControl } from '../../features/theme/theme-control';

export default function AuthenticationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-site">
      <div className="mx-auto grid min-h-dvh w-full max-w-[72rem] grid-rows-[auto_1fr] px-5 sm:px-8">
        <header className="flex items-center justify-between gap-3 py-4 sm:py-6">
          <Brand />
          <ThemeControl compact />
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto grid w-full max-w-md content-center py-7 sm:py-10 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(24rem,0.72fr)] lg:items-center lg:gap-12"
        >
          <aside className="hidden overflow-hidden rounded-2xl bg-subtle lg:block">
            <Image
              src="/images/student-team.webp"
              alt=""
              width={1440}
              height={960}
              sizes="(min-width: 1152px) 35rem, (min-width: 1024px) 50vw, 1px"
              className="aspect-[3/2] w-full object-cover"
            />
            <div className="p-6">
              <p className="text-lg font-extrabold tracking-tight">
                Give your group a shared place to work.
              </p>
              <Link
                href="/guide"
                className="mt-2 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-accent hover:underline"
              >
                Read the setup guide <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </aside>
          <div className="min-w-0 rounded-2xl border border-line bg-surface p-5 sm:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
