import { ForgotPasswordForm } from '../../../features/auth/password-forms';

export const metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold">Forgot password</h1>
      <ForgotPasswordForm />
    </>
  );
}
