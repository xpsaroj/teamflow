import Link from 'next/link';
import { roleLabel } from '../../../features/teams/contracts';
import { TeamForm } from '../../../features/teams/team-form';
import { Pager } from '../../../features/teams/team-layout';
import { pageNumber, teamsPage } from '../../../features/teams/team-queries';

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const result = await teamsPage(pageNumber((await searchParams).page));
  return (
    <>
      <h1 className="text-2xl font-semibold">Teams</h1>
      <div className="grid gap-5 md:grid-cols-[1fr_19rem]">
        <section
          aria-label="Your teams"
          className="self-start rounded-lg border border-slate-200 bg-white p-5"
        >
          {result.data.length === 0 ? (
            <p className="text-sm text-slate-600">
              No teams on this page. Create a team or open an invitation from
              your email.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {result.data.map((team) => (
                <li key={team.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link
                      href={'/teams/' + team.id}
                      className="font-semibold break-words text-cyan-900 hover:underline"
                    >
                      {team.name}
                    </Link>
                    <span className="rounded bg-slate-100 px-2 py-1 text-xs">
                      {roleLabel[team.role]}
                    </span>
                  </div>
                  {team.description && (
                    <p className="mt-1 text-sm break-words text-slate-600">
                      {team.description}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Pager path="/teams" page={result.meta} />
        </section>
        <section className="self-start rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-base font-semibold">Create a team</h2>
          <TeamForm />
        </section>
      </div>
    </>
  );
}
