import { accountPath } from '../../../features/auth/destinations';
import { SignInForm } from '../../../features/auth/sign-in-form';

export const metadata = { title: 'Create an account' };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold">Create an account</h1>
      <SignInForm mode="register" destination={accountPath(params.next)} />
    </>
  );
}
