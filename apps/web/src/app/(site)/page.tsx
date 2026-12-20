import {
  ArrowRight,
  CalendarDays,
  LayoutDashboard,
  PanelsTopLeft,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { SiteCTA } from '../../components/layout/site-content';
import { primaryLink } from '../../components/ui/auth-button';
import { continueSignedIn } from '../../features/auth/server-session';

const features = [
  {
    icon: PanelsTopLeft,
    title: 'One board for the team',
    detail:
      'Assign work, move cards between stages, and keep comments and files with the task.',
    color: 'bg-accent-soft text-accent',
  },
  {
    icon: CalendarDays,
    title: 'Deadlines in view',
    detail:
      'See what’s due this week across projects, and get reminders when deadlines are close.',
    color: 'bg-info-soft text-info',
  },
  {
    icon: LayoutDashboard,
    title: 'Progress you can check',
    detail:
      'Open the dashboard to see your assignments, overdue work, and each project’s progress.',
    color: 'bg-violet-soft text-violet-ink',
  },
];

export default async function Home() {
  await continueSignedIn('/dashboard', true);
  return (
    <div className="grid gap-12 pb-2 sm:gap-16 lg:gap-20">
      <section className="grid items-center gap-7 pt-9 sm:gap-10 sm:pt-13 lg:grid-cols-[0.95fr_1.05fr] lg:pt-14">
        <div className="max-w-2xl">
          <p className="mb-3 text-sm font-extrabold text-accent">
            Project management for student teams
          </p>
          <h1 className="site-title">
            Good work <span className="lg:block">grows together.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-secondary sm:text-lg sm:leading-8">
            Plan group projects, share the workload, and see what’s due in one
            workspace.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/register"
              className={primaryLink + ' min-h-11 gap-2 px-5'}
            >
              Create an account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link
              href="#workspace-preview"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-secondary hover:text-accent"
            >
              Explore the workspace <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <Image
          src="/images/student-team.webp"
          alt="Three students planning their project together around a table"
          width={1440}
          height={960}
          sizes="(min-width: 1280px) 36rem, (min-width: 1024px) 50vw, 94vw"
          className="aspect-[3/2] w-full rounded-2xl object-cover"
          preload
        />
      </section>

      <section
        id="workspace-preview"
        aria-labelledby="preview-title"
        className="scroll-mt-4"
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="preview-title" className="site-section-title">
              See how the work moves
            </h2>
            <p className="mt-2 max-w-xl leading-7 text-secondary">
              The board shows who’s doing what and which tasks are ready for
              review.
            </p>
          </div>
          <Link
            href="/guide"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-accent hover:underline"
          >
            Read the setup guide <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <figure className="overflow-hidden rounded-2xl border border-line bg-surface">
          {(['light', 'dark'] as const).map((theme) => (
            <Image
              key={theme}
              src={'/images/workspace-board-' + theme + '.webp'}
              alt="TeamFlow’s Kanban board with five task columns and an overdue task marked in red"
              width={1440}
              height={900}
              sizes="(min-width: 1280px) 71rem, 94vw"
              className={'h-auto w-full workspace-preview-' + theme}
            />
          ))}
          <figcaption className="border-t border-line px-4 py-3 text-xs leading-5 text-secondary sm:px-5">
            Library Wayfinding, a sample project in TeamFlow.
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="features-title">
        <h2 id="features-title" className="site-section-title">
          What your group can do
        </h2>
        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {features.map(({ title, icon: Icon, detail, color }) => (
            <li
              key={title}
              className="rounded-xl border border-line bg-surface p-5 sm:p-6"
            >
              <span
                className={
                  'mb-4 grid size-10 place-items-center rounded-lg ' + color
                }
              >
                <Icon size={20} aria-hidden="true" />
              </span>
              <h3 className="font-extrabold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-secondary">{detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <SiteCTA title="Start with your next project">
        Invite your teammates and decide what needs doing first.
      </SiteCTA>
    </div>
  );
}
