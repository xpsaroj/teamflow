'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import Link from 'next/link';
import { AuthRequestError } from '../../features/auth/auth-api';
import { RouteError } from '../../components/ui/route-error';

export default function AccountError({
  reset,
  error,
}: {
  reset: () => void;
  error: Error;
}) {
  const boundary = useQueryErrorResetBoundary();
  if (error instanceof AuthRequestError && [403, 404].includes(error.status))
    return (
      <section className="grid gap-3 p-5">
        <h1 className="workspace-title">Page not found</h1>
        <p role="alert">
          Check the link or ask a teammate to confirm your access.
        </p>
        <Link className="underline" href="/dashboard">
          Go to dashboard
        </Link>
      </section>
    );
  return (
    <RouteError
      retry={() => {
        boundary.reset();
        reset();
      }}
    />
  );
}
