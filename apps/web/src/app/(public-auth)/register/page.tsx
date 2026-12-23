import { accountPath } from '../../../features/auth/destinations';
import { continueSignedIn } from '../../../features/auth/server-session';
import { Registration } from '../../../features/auth/registration';

export const metadata = { title: 'Create an account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const destination = accountPath(params.next);
  await continueSignedIn(destination);
  return <Registration destination={destination} />;
}
