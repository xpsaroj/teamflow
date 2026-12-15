import { SignInForm } from '../../../features/auth/sign-in-form';

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold">Create an account</h1>
      <SignInForm mode="register" />
    </>
  );
}
