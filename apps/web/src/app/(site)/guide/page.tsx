import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { primaryLink, textLink } from '../../../components/ui/auth-button';

export const metadata = { title: 'Getting started' };

const steps = [
  {
    title: 'Create or join a team',
    detail:
      'Open Teams to create your own team. If you received an invitation, open its email link and sign in with the invited address.',
  },
  {
    title: 'Create a project and add teammates',
    detail:
      'Open Projects in your team, create a project, and add team members to it. Set a project deadline if your group has a final submission date.',
  },
  {
    title: 'Add tasks to the board',
    detail:
      'Give each task a title, an assignee, and a due date. Move cards as work progresses or use the card’s Move control with the keyboard.',
  },
  {
    title: 'Keep the team up to date',
    detail:
      'Check the calendar for deadlines. Discuss work directly on a task and use mentions to bring teammates into the conversation.',
  },
];

export default function GuidePage() {
  return (
    <article className="mx-auto mt-5 max-w-3xl">
      <header className="rounded-3xl bg-surface p-6 sm:p-9">
        <h1 className="text-4xl font-bold tracking-tight">Getting started</h1>
        <p className="mt-3 max-w-xl leading-7 text-secondary">
          Set up one project, invite your teammates, and decide what needs doing
          first.
        </p>
      </header>
      <ol className="mt-6 grid gap-3">
        {steps.map(({ title, detail }, index) => (
          <li
            key={title}
            className="flex items-start gap-4 rounded-2xl bg-surface p-5 shadow-xs sm:p-6"
          >
            <span
              className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div>
              <h2 className="font-bold">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-secondary">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center gap-5">
        <Link href="/register" className={primaryLink + ' gap-2'}>
          Create an account <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link href="/dashboard" className={textLink}>
          Open workspace
        </Link>
      </div>
    </article>
  );
}
