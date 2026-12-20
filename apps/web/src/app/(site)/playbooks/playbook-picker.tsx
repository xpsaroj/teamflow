'use client';
import { ViewTabs } from '../../../components/ui/view-tabs';
import {
  ArrowRight,
  ClipboardCheck,
  Copy,
  FlaskConical,
  Presentation,
  Ticket,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { primaryLink } from '../../../components/ui/auth-button';

const playbooks = [
  {
    title: 'Presentation',
    icon: Presentation,
    color: 'bg-accent-soft text-accent',
    headline: 'One story, many speakers',
    tip: 'Work backwards from the time limit. Save the last two minutes for questions and time the handoffs during rehearsal.',
    tasks: [
      'Agree on the one idea the audience should remember.',
      'Outline the opening, evidence and closing together.',
      'Assign each section to a speaker and set a time limit.',
      'Build the slides in one file and check the citations.',
      'Rehearse with a timer and practice speaker handoffs.',
      'Export a backup PDF and test it in the room.',
    ],
  },
  {
    title: 'Lab report',
    icon: FlaskConical,
    color: 'bg-violet-soft text-violet-ink',
    headline: 'From raw data to a report',
    tip: 'Ask someone who didn’t make each figure to read it without the surrounding text. If the result is unclear, revise the caption.',
    tasks: [
      'Write the research question and agree on the method.',
      'Save the original measurements and record their units.',
      'Check calculations with a second person.',
      'Create figures with labels, units and captions.',
      'Draft the results and discuss limitations.',
      'Check references, export the report and confirm submission.',
    ],
  },
  {
    title: 'Campus event',
    icon: Ticket,
    color: 'bg-warning-soft text-warning',
    headline: 'From booking to doors open',
    tip: 'Walk through the venue as a first-time visitor. Check the route from the entrance to the room and put a volunteer where the way is unclear.',
    tasks: [
      'Confirm the date, venue, capacity and budget.',
      'Check accessibility and request campus approvals.',
      'Publish the invitation with directions and an RSVP link.',
      'Assign volunteers to setup, check-in and cleanup.',
      'Test the equipment and share a run sheet with the team.',
      'Return borrowed gear and thank volunteers.',
    ],
  },
];

function Checklist({ plan }: { plan: (typeof playbooks)[number] }) {
  const Icon = plan.icon;
  const [result, setResult] = useState<'copied' | 'manual'>();
  const text = [plan.title, ...plan.tasks.map((task) => '- [ ] ' + task)].join(
    '\n',
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('manual');
    }
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr] lg:gap-12">
      <div className="max-w-md">
        <span
          className={
            'mb-5 grid size-14 place-items-center rounded-2xl ' + plan.color
          }
        >
          <Icon aria-hidden="true" size={28} />
        </span>
        <h2 className="site-section-title">{plan.headline}</h2>
        <p className="mt-4 leading-7 text-secondary">{plan.tip}</p>
        <Link
          href="/teams"
          className="mt-4 inline-flex min-h-11 items-center gap-2 font-bold text-accent hover:underline"
        >
          Open teams <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <div className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-8">
        <h3 className="kicker">{plan.title} checklist</h3>
        <ol className="my-6 grid gap-4">
          {plan.tasks.map((task, index) => (
            <li key={task} className="flex items-baseline gap-4 leading-6">
              <span aria-hidden="true" className="editorial text-xl text-quiet">
                0{index + 1}
              </span>
              {task}
            </li>
          ))}
        </ol>
        <button
          className={primaryLink + ' gap-2 min-h-11'}
          onClick={() => void copy()}
        >
          {result === 'copied' ? (
            <ClipboardCheck aria-hidden="true" size={17} />
          ) : (
            <Copy aria-hidden="true" size={17} />
          )}{' '}
          Copy checklist
        </button>
        <p role="status" className="mt-2 text-sm text-secondary">
          {result === 'copied'
            ? 'Checklist copied.'
            : result === 'manual'
              ? 'Clipboard unavailable. Select the text below to copy it.'
              : null}
        </p>
        {result === 'manual' && (
          <textarea
            aria-label="Checklist text"
            readOnly
            onFocus={(e) => {
              e.target.select();
            }}
            rows={8}
            value={text}
            className="mt-2 w-full rounded-lg border border-control bg-subtle p-3 text-sm"
          />
        )}
      </div>
    </div>
  );
}
export function PlaybookPicker() {
  return (
    <ViewTabs
      label="Project type"
      views={playbooks.map((plan) => ({
        title: plan.title,
        panel: <Checklist plan={plan} />,
      }))}
    />
  );
}
