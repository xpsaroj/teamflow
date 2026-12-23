'use client';

import { useQueryClient } from '@tanstack/react-query';
import { use } from 'react';
import { prefetch, useResources } from '../../../features/auth/queries';
import { ArrowUpRight, Plus, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '../../../components/ui/empty-state';
import { roleLabel } from '../../../features/teams/contracts';
import { TeamForm } from '../../../features/teams/team-form';
import { Pager } from '../../../features/teams/team-layout';
import {
  pageNumber,
  teamsPage,
  teamDetail,
} from '../../../features/teams/team-queries';

export default function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const client = useQueryClient();
  const [result] = useResources(teamsPage(pageNumber(use(searchParams).page)));
  return (
    <div data-workspace-page className="grid min-w-0 gap-5">
      <header className="workspace-header">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <UsersRound size={23} aria-hidden="true" />
        </span>
        <div>
          <h1 className="workspace-title">Teams</h1>
          <p className="mt-1 text-sm text-secondary">
            {result.meta.totalItems}{' '}
            {result.meta.totalItems === 1 ? 'team' : 'teams'}
          </p>
        </div>
      </header>
      <div className="grid min-w-0 items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)]">
        <section aria-label="Your teams" className="grid min-w-0 gap-3">
          {result.data.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title="No teams on this page"
              description="Create a team or open an invitation from your email."
            />
          ) : (
            <ul className="grid gap-3">
              {result.data.map((team) => (
                <li key={team.id}>
                  <Link
                    href={'/teams/' + team.id}
                    onFocus={() => {
                      prefetch(client, teamDetail(team.id));
                    }}
                    onMouseEnter={() => {
                      prefetch(client, teamDetail(team.id));
                    }}
                    aria-label={team.name}
                    className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-xl border border-line bg-surface p-4 hover:border-focus hover:bg-subtle sm:p-5"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-11 place-items-center rounded-xl bg-violet-soft text-lg font-extrabold text-violet-ink"
                    >
                      {Array.from(team.name)[0]?.toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="min-w-0 break-words font-bold text-ink group-hover:text-accent">
                          {team.name}
                        </span>
                        <span className="rounded bg-muted px-2 py-1 text-xs text-secondary">
                          {roleLabel[team.role]}
                        </span>
                      </span>
                      {team.description && (
                        <span className="mt-1 block line-clamp-2 break-words text-sm text-quiet">
                          {team.description}
                        </span>
                      )}
                    </span>
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                      className="mt-1 text-quiet group-hover:text-accent"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pager path="/teams" page={result.meta} />
        </section>
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <Plus size={18} aria-hidden="true" className="text-accent" /> Create
            a team
          </h2>
          <TeamForm />
        </section>
      </div>
    </div>
  );
}
