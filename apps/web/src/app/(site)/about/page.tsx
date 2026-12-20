import Link from 'next/link';
import Image from 'next/image';
import { SiteCTA, SiteIntro } from '../../../components/layout/site-content';

export const metadata = {
  title: 'About',
  description:
    'Why TeamFlow is designed for campus teams and how it fits into a student project.',
};

const useCases = [
  {
    color: 'bg-accent-soft',
    title: 'Coursework and capstones',
    detail:
      'Divide research, drafting, and review across your group. Give each handoff an owner and a due date.',
  },
  {
    color: 'bg-violet-soft',
    title: 'Labs and studio projects',
    detail:
      'Keep feedback and files next to the work they refer to. Use the board to show what’s ready for the next review.',
  },
  {
    color: 'bg-warning-soft',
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
            A group project might start in a lecture hall and finish at a
            kitchen table. TeamFlow keeps the plan in reach between meetings.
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
        className="grid gap-4 py-4 sm:py-9 md:grid-cols-[1fr_1.2fr] md:gap-8"
      >
        <h2 id="about-workflow" className="site-section-title">
          “Wait, who’s <em className="editorial">doing that?”</em>
        </h2>
        <p className="max-w-2xl leading-7 text-secondary">
          A teammate finishes the slides while you’re in class. By dinner, the
          link is buried in a group chat. In TeamFlow, the draft, the person
          reviewing it and the deadline live on the same card.
        </p>
      </section>
      <section aria-labelledby="use-cases-title">
        <h2 id="use-cases-title" className="site-section-title">
          On campus
        </h2>
        <ul className="mt-7 grid gap-5 md:grid-cols-3">
          {useCases.map(({ title, detail, color }) => (
            <li key={title} className={'rounded-xl p-6 ' + color}>
              <h3 className="text-lg font-extrabold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-secondary">{detail}</p>
            </li>
          ))}
        </ul>
        <Link
          href="/playbooks"
          className="mt-4 inline-flex min-h-11 items-center font-bold text-accent hover:underline"
        >
          Explore project playbooks →
        </Link>
      </section>
      <SiteCTA title="Bring your next project together">
        Set up a team for a class, lab, or club and invite the people doing the
        work with you.
      </SiteCTA>
    </div>
  );
}
