import {
  ArrowRight,
  ClipboardCheck,
  MessageSquareText,
  UserRoundCheck,
} from 'lucide-react';
import Link from 'next/link';
import { primaryLink } from '../../../components/ui/auth-button';

export const metadata = { title: 'About' };

const values = [
  {
    icon: UserRoundCheck,
    title: 'Clear ownership',
    detail:
      'Assign one or more teammates and keep the next step visible to the group.',
    color: 'bg-accent-soft text-accent',
  },
  {
    icon: MessageSquareText,
    title: 'Context stays with the work',
    detail:
      'Use task comments, mentions, and attachments to keep decisions easy to find.',
    color: 'bg-violet-soft text-violet-ink',
  },
  {
    icon: ClipboardCheck,
    title: 'Progress everyone can see',
    detail:
      'Update a board card and teammates can follow the change through the board, dashboard, and activity feed.',
    color: 'bg-warning-soft text-warning',
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="mt-5 rounded-3xl bg-surface p-6 sm:p-10 lg:p-12">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          About TeamFlow
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-secondary">
          TeamFlow gives student teams a shared workspace for group assignments,
          studio projects, lab work, and club activities. Teams organize work
          into projects, and each project has its own tasks and board.
        </p>
      </section>
      <section aria-labelledby="about-workflow" className="mt-9">
        <h2 id="about-workflow" className="text-2xl font-bold tracking-tight">
          How TeamFlow supports your team
        </h2>
        <ul className="mt-5 grid gap-3 md:grid-cols-3">
          {values.map(({ title, detail, icon: Icon, color }) => (
            <li key={title} className="rounded-2xl bg-surface p-6 shadow-xs">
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
        <Link href="/guide" className={primaryLink + ' mt-6 gap-2'}>
          Get started <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
    </>
  );
}
