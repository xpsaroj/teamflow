import { RestoreSession } from '../../../features/auth/restore-session';
import { accountPath } from '../../../features/auth/destinations';

export default async function SessionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Session
      </h1>
      <RestoreSession destination={accountPath(params.next)} />
    </>
  );
}
