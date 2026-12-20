import type { Metadata } from 'next';
import { PasswordForm } from '../../../features/auth/password-forms';

export const metadata: Metadata = {
  title: 'Reset password',
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        Reset password
      </h1>
      <PasswordForm mode="reset" />
    </>
  );
}
