import Image from 'next/image';
import { SiteCTA, SiteIntro } from '../../../components/layout/site-content';

export const metadata = {
  title: 'About',
  description:
    'Why TeamFlow is designed for campus teams and how it fits into a student project.',
};

const useCases = [
  {
    title: 'Coursework and capstones',
    detail:
      'Divide research, drafting, and review across your group. Give each handoff an owner and a due date.',
  },
  {
    title: 'Labs and studio projects',
    detail:
      'Keep feedback and files next to the work they refer to. Use the board to show what’s ready for the next review.',
  },
  {
    title: 'Clubs and campus events',
    detail:
      'Give volunteers one place to see assignments, event deadlines, and changes to the plan.',
  },
];

export default function AboutPage() {
  return (
    <div className="grid gap-10 sm:gap-14">
      <div className="grid items-center gap-6 pt-1 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:pt-10">
        <SiteIntro title="About TeamFlow">
          <p>
            TeamFlow is built for the way students work together: between
            classes, across schedules, and around a shared deadline.
          </p>
        </SiteIntro>
        <Image
          src="/images/student-studio.webp"
          alt="Students in a university studio reviewing a cardboard model and paper plans"
          width={1320}
          height={880}
          sizes="(min-width: 1280px) 37rem, (min-width: 1024px) 50vw, 94vw"
          className="aspect-[3/2] w-full rounded-2xl object-cover"
        />
      </div>
      <section
        aria-labelledby="about-workflow"
        className="grid gap-4 rounded-2xl bg-subtle p-6 sm:p-9 md:grid-cols-[1fr_1.2fr] md:gap-8"
      >
        <h2 id="about-workflow" className="site-section-title">
          A shared plan your group can keep up with
        </h2>
        <p className="max-w-2xl leading-7 text-secondary">
          Group work gets harder when assignments are scattered across chats,
          calendars, and documents. TeamFlow keeps the plan in one place. Open a
          task to see who owns it, what was decided, and what needs to happen
          next.
        </p>
      </section>
      <section aria-labelledby="use-cases-title">
        <h2 id="use-cases-title" className="site-section-title">
          Where it fits
        </h2>
        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {useCases.map(({ title, detail }) => (
            <li
              key={title}
              className="rounded-xl border border-line bg-surface p-5 sm:p-6"
            >
              <h3 className="font-extrabold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-secondary">{detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <SiteCTA title="Bring your next project together">
        Set up a team for a class, lab, or club and invite the people doing the
        work with you.
      </SiteCTA>
    </div>
  );
}
