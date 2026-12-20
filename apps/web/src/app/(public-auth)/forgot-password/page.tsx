import { ForgotPasswordForm } from '../../../features/auth/password-forms';

export const metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Forgot password
      </h1>
      <ForgotPasswordForm />
    </>
  );
}
