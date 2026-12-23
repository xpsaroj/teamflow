import { ArrowRight, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { SiteIntro } from '../../../components/layout/site-content';
import { primaryLink } from '../../../components/ui/auth-button';

export const metadata = {
  title: 'Getting started',
  description:
    'Set up a team, invite classmates, and manage your first project in TeamFlow.',
};

const steps = [
  {
    id: 'team',
    title: 'Create a team or accept an invitation',
    detail:
      'Open Teams to create a team. To join an existing team, open the invitation email and sign in or register with the address it was sent to.',
  },
  {
    id: 'project',
    title: 'Set up your first project',
    detail:
      'Open Projects inside your team and choose New project. Give it a name and a deadline, then add the teammates who need access.',
  },
  {
    id: 'tasks',
    title: 'Add work to the board',
    detail:
      'Create a card for each piece of work, give it an owner, and set a due date. Drag a card as work progresses or use its Move control with the keyboard.',
  },
  {
    id: 'follow-up',
    title: 'Keep the plan current',
    detail:
      'Check Calendar for upcoming deadlines. Post decisions as task comments and mention teammates when you need their input.',
  },
];

const questions = [
  {
    question: 'Which email should I use to accept an invitation?',
    answer:
      'Use the exact address your teammate invited. If you’re new, choose Create an account from the invitation. Set your name and password, then accept the invitation.',
  },
  {
    question: 'Can everyone edit a project?',
    answer:
      'Access depends on your role and project membership. Ask a team admin or project manager to add you to the project if you can’t find it.',
  },
  {
    question: 'Can I move a task without dragging?',
    answer:
      'Yes. Open Move on the task card, pick a column, and choose Move card. Use the same control to reorder cards within a column.',
  },
];

export default function GuidePage() {
  return (
    <>
      <SiteIntro title="Getting started">
        <p>
          From your first invitation to your first review, here’s how to get a
          group project moving.
        </p>
      </SiteIntro>
      <div className="grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
        <nav
          aria-label="Guide contents"
          className="hidden rounded-xl bg-subtle p-5 lg:sticky lg:top-5 lg:block"
        >
          <h2 className="text-sm font-extrabold">On this page</h2>
          <ul className="mt-2 grid gap-0.5 text-sm text-secondary">
            {steps.map(({ id, title }) => (
              <li key={id}>
                <a
                  href={'#' + id}
                  className="block rounded-md py-2 leading-5 hover:text-accent hover:underline"
                >
                  {title}
                </a>
              </li>
            ))}
            <li>
              <a
                href="#common-questions"
                className="block rounded-md py-2 hover:text-accent hover:underline"
              >
                Common questions
              </a>
            </li>
          </ul>
        </nav>
        <article className="grid min-w-0 gap-9">
          <ol className="grid gap-8">
            {steps.map(({ id, title, detail }, index) => (
              <li
                key={id}
                id={id}
                className="flex scroll-mt-5 items-start gap-5"
              >
                <span
                  className="editorial shrink-0 text-3xl text-accent"
                  aria-hidden="true"
                >
                  0{index + 1}
                </span>
                <div>
                  <h2 className="text-base font-extrabold sm:text-lg">
                    {title}
                  </h2>
                  <p className="mt-1.5 max-w-2xl text-base leading-7 text-secondary">
                    {detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href="/playbooks"
            className="flex items-center justify-between gap-3 rounded-xl bg-accent-soft p-5 font-bold text-accent hover:underline"
          >
            Need ideas for your first tasks? Browse project playbooks{' '}
            <ArrowRight aria-hidden="true" size={19} />
          </Link>
          <section id="common-questions" className="scroll-mt-5">
            <h2 className="site-section-title">Common questions</h2>
            <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">
              {questions.map(({ question, answer }) => (
                <details
                  key={question}
                  className="group border-b border-line last:border-b-0"
                >
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-extrabold hover:bg-subtle focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                    {question}
                    <ChevronDown
                      size={17}
                      aria-hidden="true"
                      className="shrink-0 text-quiet group-open:rotate-180"
                    />
                  </summary>
                  <p className="px-4 pt-1 pb-4 text-sm leading-6 text-secondary">
                    {answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/register" className={primaryLink + ' min-h-11 gap-2'}>
              Create an account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center text-sm font-bold text-accent hover:underline"
            >
              Open workspace
            </Link>
          </div>
        </article>
      </div>
    </>
  );
}
