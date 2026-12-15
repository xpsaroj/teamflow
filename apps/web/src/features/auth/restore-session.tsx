'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FormNotice, textLink } from '../../components/ui/auth-button';
import { errorMessage, renewSession } from './auth-api';
import { withDestination } from './destinations';

export function RestoreSession({ destination }: { destination: string }) {
  const router = useRouter();
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    void renewSession()
      .then((restored) => {
        if (!cancelled) {
          router.replace(
            restored
              ? destination
              : withDestination('/login?expired=1', destination),
          );
          router.refresh();
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailure(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [destination, router]);

  return failure ? (
    <div className="grid gap-4">
      <FormNotice error={failure} />
      <Link href="/login" className={textLink}>
        Back to sign in
      </Link>
    </div>
  ) : (
    <p role="status" className="text-sm text-slate-600">
      Restoring your session…
    </p>
  );
}
