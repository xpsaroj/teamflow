import { RestoreSession } from '../../../features/auth/restore-session';
import { accountPath } from '../../../features/auth/server-session';

export default async function SessionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold">Session</h1>
      <RestoreSession destination={accountPath(params.next)} />
    </>
  );
}
