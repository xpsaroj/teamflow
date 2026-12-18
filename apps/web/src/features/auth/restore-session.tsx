'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FormNotice, textLink } from '../../components/ui/auth-button';
import { errorMessage, renewSession } from './auth-api';
import { withDestination } from './destinations';

export function RestoreSession({ destination }: { destination: string }) {
  const [failure, setFailure] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    void renewSession()
      .then((restored) => {
        if (!cancelled) {
          window.location.replace(
            restored
              ? destination
              : withDestination('/login?expired=1', destination),
          );
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailure(errorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [destination]);

  return failure ? (
    <div className="grid gap-4">
      <FormNotice error={failure} />
      <Link href="/login" className={textLink}>
        Back to sign in
      </Link>
    </div>
  ) : (
    <p role="status" className="text-sm text-quiet">
      Restoring your session…
    </p>
  );
}
