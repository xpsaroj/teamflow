'use client';

import { useId, useRef, useState } from 'react';
import { errorMessage } from '../../features/auth/auth-api';
import { AuthButton, FormNotice, textLink } from './auth-button';

export function ConfirmAction({
  label,
  details,
  action,
}: {
  label: string;
  details: string;
  action: () => Promise<void>;
}) {
  const title = useId();
  const description = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      await action();
      dialog.current?.close();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={textLink}
        onClick={() => {
          setError(undefined);
          dialog.current?.showModal();
        }}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        aria-describedby={description}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        className="m-auto w-[min(90vw,26rem)] rounded-lg border border-slate-200 bg-white p-5 text-slate-900 backdrop:bg-slate-950/50"
      >
        <h2 className="text-lg font-semibold" id={title}>
          {label}
        </h2>
        <p className="mt-2 text-sm text-slate-600" id={description}>
          {details}
        </p>
        <div className="mt-3">
          <FormNotice error={error} />
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-4">
          <button
            type="button"
            className={textLink}
            disabled={busy}
            onClick={() => {
              dialog.current?.close();
            }}
          >
            Cancel
          </button>
          <AuthButton
            type="button"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? 'Working…' : 'Confirm'}
          </AuthButton>
        </div>
      </dialog>
    </>
  );
}
