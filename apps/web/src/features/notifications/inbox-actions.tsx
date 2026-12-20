'use client';

import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { z } from 'zod';
import { FormNotice, textLink } from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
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
      if (!id) throw failure;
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
        <ConfirmAction
          intent="readAll"
          label="Mark all as read"
          details="Mark notifications on every page as read? They’ll stay in All updates, but you can’t mark them unread again."
          disabled={disabled}
          action={read}
        />
      )}
      <FormNotice error={error} />
    </div>
  );
}
