import {
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  PanelsTopLeft,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { primaryLink, textLink } from '../../components/ui/auth-button';
import { continueSignedIn } from '../../features/auth/server-session';

const capabilities = [
  {
    icon: PanelsTopLeft,
    title: 'See who owns what',
    detail: 'Assign tasks and move work from to do to done on a shared board.',
    color: 'bg-accent-soft text-accent',
  },
  {
    icon: CalendarDays,
    title: 'Keep deadlines in view',
    detail:
      'See upcoming work across projects in the calendar and get reminders as deadlines approach.',
    color: 'bg-warning-soft text-warning',
  },
  {
    icon: ChartNoAxesCombined,
    title: 'Know how the team is doing',
    detail:
      'Follow project progress, activity, and your own tasks from one dashboard.',
    color: 'bg-violet-soft text-violet-ink',
  },
];

export default async function Home() {
  await continueSignedIn('/dashboard', true);
  return (
    <>
      <section className="mt-5 grid items-center gap-7 overflow-hidden rounded-3xl bg-surface p-5 sm:p-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:p-11">
        <div className="min-w-0 lg:py-6">
          <p className="mb-4 text-sm font-bold text-accent">
            Project management for student teams
          </p>
          <h1 className="max-w-xl text-4xl leading-[1.04] font-bold tracking-tight sm:text-6xl lg:text-[4.25rem]">
            Good work grows{' '}
            <em className="block font-serif font-normal text-accent">
              together.
            </em>
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-secondary sm:text-lg">
            Give your group one place to plan projects, share the workload, and
            keep track of what’s due.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/register"
              className={primaryLink + ' min-h-12 gap-2 px-5'}
            >
              Create an account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/guide" className={textLink}>
              See how it works
            </Link>
          </div>
        </div>
        <Image
          src="/images/student-team.webp"
          alt="Three students planning their project together around a table"
          width={1440}
          height={960}
          sizes="(min-width: 1024px) 51vw, 94vw"
          className="aspect-[3/2] w-full rounded-2xl object-cover"
          preload
        />
      </section>
      <section aria-labelledby="workflow-title" className="mt-11 sm:mt-14">
        <h2
          id="workflow-title"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          From first meeting to final deadline
        </h2>
        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {capabilities.map(({ title, icon: Icon, detail, color }) => (
            <li
              key={title}
              className="rounded-2xl bg-surface p-5 shadow-xs sm:p-6"
            >
              <span
                className={
                  'mb-4 grid size-11 place-items-center rounded-xl ' + color
                }
              >
                <Icon size={21} aria-hidden="true" />
              </span>
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-secondary">{detail}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
