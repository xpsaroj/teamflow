'use client';

import { AuthButton } from '../../components/ui/auth-button';

export default function AccountError() {
  return (
    <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5">
      <h1 className="text-xl font-semibold">Account unavailable</h1>
      <p role="alert" className="text-sm text-slate-600">
        Your account could not be loaded.
      </p>
      <AuthButton
        type="button"
        className="justify-self-start"
        onClick={() => {
          window.location.reload();
        }}
      >
        Try again
      </AuthButton>
    </section>
  );
}
