'use client';

import { useEffect } from 'react';
import { apiRequest } from './auth-api';
import { profileSchema } from './contracts';

export function ContinueSignedIn({ destination }: { destination: string }) {
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest(
      '/api/auth/me',
      'GET',
      profileSchema,
      undefined,
      controller.signal,
    )
      .then(() => {
        if (!controller.signal.aborted) window.location.replace(destination);
      })
      .catch(() => {
        // Public pages stay available when signed out or the API is offline.
      });
    return () => {
      controller.abort();
    };
  }, [destination]);
  return null;
}
