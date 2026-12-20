import { accountPath } from '../../../features/auth/destinations';
import { continueSignedIn } from '../../../features/auth/server-session';
import { SignInForm } from '../../../features/auth/sign-in-form';

export const metadata = { title: 'Create an account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const destination = accountPath(params.next);
  await continueSignedIn(destination);
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Create an account
      </h1>
      <SignInForm mode="register" destination={destination} />
    </>
  );
}
