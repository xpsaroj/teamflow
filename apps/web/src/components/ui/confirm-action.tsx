'use client';

import {
  Archive,
  ArchiveRestore,
  Trash2,
  UserMinus,
  Ban,
  LogOut,
  MonitorX,
  CheckCheck,
  MailX,
  ArrowRightLeft,
  ShieldCheck,
} from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { errorMessage } from '../../features/auth/auth-api';
import { AuthButton, FormNotice } from './auth-button';

const destructive = {
  trigger: 'remove',
  confirm: 'destructive',
  iconStyle: 'bg-danger-soft text-danger',
} as const;
const standard = {
  trigger: 'primary',
  confirm: 'primary',
  iconStyle: 'bg-accent-soft text-accent',
} as const;

const intents = {
  delete: { ...destructive, icon: Trash2, trigger: 'danger' },
  remove: { ...destructive, icon: UserMinus },
  revoke: { ...destructive, icon: Ban },
  signOut: { ...standard, icon: LogOut, trigger: 'quiet' },
  switchAccount: { ...standard, icon: ArrowRightLeft, trigger: 'secondary' },
  signOutAll: { ...destructive, icon: LogOut, trigger: 'danger' },
  endSession: { ...destructive, icon: MonitorX },
  decline: { ...destructive, icon: MailX },
  readAll: { ...standard, icon: CheckCheck },
  changeRole: { ...standard, icon: ShieldCheck },
  archive: {
    icon: Archive,
    trigger: 'secondary',
    confirm: 'warning',
    iconStyle: 'bg-warning-soft text-warning',
  },
  restore: {
    icon: ArchiveRestore,
    trigger: 'secondary',
    confirm: 'positive',
    iconStyle: 'bg-success-soft text-success',
  },
} as const;

export function ConfirmAction({
  intent,
  compact = false,
  iconOnly = false,
  disabled = false,
  className = 'w-fit',
  confirmLabel,
  label,
  details,
  action,
}: {
  intent: keyof typeof intents;
  compact?: boolean;
  iconOnly?: boolean;
  disabled?: boolean;
  className?: string;
  confirmLabel?: string;
  label: string;
  details: string;
  action: () => Promise<void>;
}) {
  const { icon: Icon, trigger, confirm: variant, iconStyle } = intents[intent];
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
      <AuthButton
        type="button"
        aria-haspopup="dialog"
        variant={compact && intent === 'delete' ? 'remove' : trigger}
        className={className}
        disabled={disabled}
        onClick={() => {
          setError(undefined);
          dialog.current?.showModal();
        }}
      >
        <Icon size={iconOnly ? 20 : 16} aria-hidden="true" />
        <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
      </AuthButton>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        aria-describedby={description}
        aria-busy={busy}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        className="m-auto max-h-[90dvh] w-[min(92vw,26rem)] overflow-auto rounded-2xl border border-line bg-surface p-5 text-left text-ink shadow-xl backdrop:bg-backdrop/50 sm:p-6"
      >
        <span
          className={
            'mb-4 grid size-11 place-items-center rounded-xl ' + iconStyle
          }
        >
          <Icon aria-hidden="true" size={22} />
        </span>
        <h2 className="text-xl font-bold" id={title}>
          {label}
        </h2>
        <p
          className="mt-2 text-sm leading-6 font-normal text-secondary [overflow-wrap:anywhere]"
          id={description}
        >
          {details}
        </p>
        <div className="mt-3">
          <FormNotice error={error} />
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2 max-[360px]:[&>button]:grow">
          <AuthButton
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              dialog.current?.close();
            }}
          >
            Cancel
          </AuthButton>
          <AuthButton
            variant={variant}
            type="button"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? 'Working…' : (confirmLabel ?? label)}
          </AuthButton>
        </div>
      </dialog>
    </>
  );
}
