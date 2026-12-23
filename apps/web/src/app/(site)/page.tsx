import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ZoomIn,
  MessagesSquare,
  PanelsTopLeft,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { PaperFlight } from '../../components/layout/paper-flight';
import { SiteCTA } from '../../components/layout/site-content';
import { primaryLink } from '../../components/ui/auth-button';
import { ContinueSignedIn } from '../../features/auth/continue-signed-in';

const features = [
  {
    icon: PanelsTopLeft,
    title: 'Divide the work',
    detail:
      'Give each card a due date and an owner. Drag it into review when it’s ready.',
    color: 'bg-accent-soft text-accent',
  },
  {
    icon: MessagesSquare,
    title: 'Keep feedback close',
    detail:
      'Attach a draft and tag your reviewer. The conversation stays with the task.',
    color: 'bg-violet-soft text-violet-ink',
  },
  {
    icon: CalendarDays,
    title: 'See the week ahead',
    detail:
      'Check upcoming deadlines across classes and clubs in one calendar.',
    color: 'bg-warning-soft text-warning',
  },
];
export default function Home() {
  return (
    <div className="grid min-w-0 gap-14 sm:gap-20 lg:gap-24">
      <ContinueSignedIn destination="/dashboard" />
      <section className="grid min-w-0 items-center gap-6 pt-8 sm:pt-12 md:grid-cols-[1fr_1.05fr] lg:pt-14">
        <div>
          <h1 className="site-title text-[clamp(2.5rem,6.2vw,4.75rem)]!">
            Group work,
            <br />{' '}
            <em className="editorial relative isolate inline-block">
              less guesswork.
              <svg
                aria-hidden="true"
                viewBox="0 0 400 20"
                preserveAspectRatio="none"
                className="absolute -bottom-[.09em] left-0 -z-10 h-[.26em] w-full fill-primary"
              >
                <path d="M1 16Q180 -11 400 9L393 18Q199 7 5 20Z" />
              </svg>
            </em>
          </h1>
          <p className="mt-7 max-w-md text-base leading-7 text-secondary lg:text-lg lg:leading-8">
            TeamFlow gives student teams one place to split up tasks, share
            drafts and keep track of deadlines.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-3 min-[375px]:gap-x-6 gap-y-2">
            <Link
              href="/register"
              className={
                primaryLink +
                ' rounded-full! min-h-12 gap-2 px-4 min-[375px]:px-6'
              }
            >
              Get started <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <a
              href="#workspace-preview"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:text-accent"
            >
              See the board <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="mx-auto w-full max-w-[34rem]">
          <PaperFlight />
        </div>
      </section>
      <section
        id="workspace-preview"
        aria-labelledby="preview-title"
        className="min-w-0 scroll-mt-6"
      >
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <h2 id="preview-title" className="site-section-title">
            One board. <em className="editorial">Everyone’s part.</em>
          </h2>
          <Link
            href="/guide"
            className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-accent hover:underline"
          >
            Read the setup guide <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <figure className="rounded-2xl bg-[light-dark(#e2ebff,#29263a)] p-3 sm:p-7 lg:p-10">
          {(['light', 'dark'] as const).map((theme) => (
            <a
              key={theme}
              href={'/images/workspace-board-' + theme + '.webp'}
              aria-label="View sample board at full size"
              className={
                'block rounded-lg cursor-zoom-in workspace-preview-' + theme
              }
            >
              <Image
                src={'/images/workspace-board-' + theme + '.webp'}
                alt="TeamFlow’s Kanban board with five task columns and an overdue task marked in red"
                width={1440}
                height={900}
                sizes="(min-width: 1280px) 71rem, 94vw"
                className="h-auto w-full rounded-lg shadow-md"
              />
              <span className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-ink hover:underline">
                <ZoomIn size={16} aria-hidden="true" />
                View full size
              </span>
            </a>
          ))}

          <figcaption className="mt-1 text-center text-xs font-semibold text-secondary">
            Library Wayfinding · Sample project board
          </figcaption>
        </figure>
        <ul className="mt-9 grid gap-7 md:grid-cols-3 lg:gap-14">
          {features.map(({ icon: Icon, title, detail, color }) => (
            <li key={title}>
              <h3 className="flex items-center gap-3 text-lg font-extrabold tracking-tight">
                <span
                  className={
                    'grid size-10 place-items-center rounded-xl ' + color
                  }
                >
                  <Icon size={20} aria-hidden="true" />
                </span>
                {title}
              </h3>
              <p className="mt-3 leading-7 text-secondary">{detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
        <Image
          src="/images/student-team.webp"
          alt="Three students planning their project together around a table"
          width={1440}
          height={960}
          sizes="(min-width: 1280px) 34rem, (min-width: 768px) 45vw, 94vw"
          className="rounded-2xl"
        />
        <div>
          <p className="kicker mb-4 flex items-center gap-2">
            <BookOpen aria-hidden="true" size={17} /> Project playbooks
          </p>
          <h2 className="site-section-title">
            What’s due before <em className="editorial">the due date?</em>
          </h2>
          <p className="my-4 max-w-md leading-7 text-secondary">
            Start your first meeting with a plan. Pick a checklist for a
            presentation, a lab report or a campus event and share it with your
            team.
          </p>
          <Link
            href="/playbooks"
            className="inline-flex min-h-11 items-center gap-2 font-bold text-accent hover:underline"
          >
            Find a playbook <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <SiteCTA title="Ready for your first project?">
        Invite your classmates and choose your first task.
      </SiteCTA>
    </div>
  );
}
