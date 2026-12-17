'use client';

import { Check, CheckCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { apiRequest, errorMessage } from '../auth/auth-api';
import { notificationReadEvent } from './contracts';

export function InboxReadButton({
  id,
  disabled,
}: {
  id?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function read() {
    setBusy(true);
    setError('');
    try {
      await apiRequest(
        '/api/notifications/' + (id ? id + '/read' : 'read-all'),
        'PATCH',
        z.null(),
      );
      window.dispatchEvent(new Event(notificationReadEvent));
      router.refresh();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid justify-items-start gap-2">
      {id ? (
        <button
          type="button"
          className={
            textLink + ' inline-flex items-center gap-1.5 disabled:opacity-50'
          }
          disabled={busy || disabled}
          onClick={() => void read()}
        >
          <Check aria-hidden="true" size={15} />{' '}
          {busy ? 'Saving…' : 'Mark as read'}
        </button>
      ) : (
        <AuthButton
          type="button"
          className="gap-2"
          disabled={busy || disabled}
          onClick={() => void read()}
        >
          <CheckCheck aria-hidden="true" size={17} />{' '}
          {busy ? 'Saving…' : 'Mark all as read'}
        </AuthButton>
      )}
      <FormNotice error={error} />
    </div>
  );
}
