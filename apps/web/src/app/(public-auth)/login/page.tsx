import { accountPath } from '../../../features/auth/destinations';
import { continueSignedIn } from '../../../features/auth/server-session';
import { SignInForm } from '../../../features/auth/sign-in-form';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string; password?: string; next?: string }>;
}) {
  const params = await searchParams;
  const destination = accountPath(params.next);
  await continueSignedIn(destination);
  const notice =
    params.password === 'updated'
      ? 'Your password was updated. Sign in with your new password.'
      : params.expired === '1'
        ? 'Your session expired. Sign in to continue.'
        : undefined;
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Sign in
      </h1>
      <SignInForm mode="login" notice={notice} destination={destination} />
    </>
  );
}
