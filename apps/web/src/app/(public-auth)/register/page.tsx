import { accountPath } from '../../../features/auth/destinations';
import { ContinueSignedIn } from '../../../features/auth/continue-signed-in';
import { Registration } from '../../../features/auth/registration';

export const metadata = { title: 'Create an account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const destination = accountPath(params.next);
  return (
    <>
      <ContinueSignedIn destination={destination} />
      <Registration destination={destination} />
    </>
  );
}
