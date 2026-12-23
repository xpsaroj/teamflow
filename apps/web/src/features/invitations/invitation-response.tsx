'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { ConfirmAction } from '../../components/ui/confirm-action';
import {
  apiRequest,
  authRequest,
  AuthRequestError,
  errorMessage,
} from '../auth/auth-api';
import { withDestination } from '../auth/destinations';
import { formatDate, roleLabel, teamRole } from '../teams/contracts';

import { invitationKey as storageKey } from '../auth/destinations';
const tokenPattern =
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/;
const preview = z.object({
  teamName: z.string(),
  role: teamRole,
  expiresAt: z.iso.datetime(),
});
const outcome = z.object({
  teamId: z.uuid(),
  status: z.enum(['ACCEPTED', 'REJECTED']),
});
type Decision = z.infer<typeof outcome>['status'];
type State =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'sign-in' }
  | { kind: 'rejected' }
  | { kind: 'ready'; token: string; invitation: z.infer<typeof preview> }
  | { kind: 'error'; message: string; switchAccount: boolean };

function pendingToken(): string | null {
  const fragment = window.location.hash;
  const supplied = new URLSearchParams(fragment.slice(1)).get('token');
  if (fragment) window.history.replaceState(null, '', window.location.pathname);
  if (supplied !== null) {
    if (tokenPattern.test(supplied)) {
      sessionStorage.setItem(storageKey, supplied);
      return supplied;
    }
    sessionStorage.removeItem(storageKey);
    return null;
  }
  const stored = sessionStorage.getItem(storageKey);
  return stored && tokenPattern.test(stored) ? stored : null;
}

export function InvitationResponse() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const loginLink = withDestination('/login', '/invitations');
  const registerLink = withDestination('/register', '/invitations');

  useEffect(() => {
    let latest = 0;
    async function inspect() {
      const request = ++latest;
      try {
        const token = pendingToken();
        if (!token) {
          setState({ kind: 'missing' });
          return;
        }
        const invitation = await apiRequest(
          '/api/invitations/preview',
          'POST',
          preview,
          { token },
        );
        if (request === latest) setState({ kind: 'ready', token, invitation });
      } catch (failure) {
        if (request !== latest) return;
        if (failure instanceof AuthRequestError && failure.status === 401) {
          setState({ kind: 'sign-in' });
        } else {
          if (failure instanceof AuthRequestError && failure.status === 410)
            sessionStorage.removeItem(storageKey);
          setState({
            kind: 'error',
            message: errorMessage(failure),
            switchAccount:
              failure instanceof AuthRequestError && failure.status === 404,
          });
        }
      }
    }
    function openLink() {
      if (!window.location.hash) return;
      setError(undefined);
      setState({ kind: 'loading' });
      void inspect();
    }
    void inspect();
    window.addEventListener('hashchange', openLink);
    return () => {
      latest++;
      window.removeEventListener('hashchange', openLink);
    };
  }, []);

  async function decide(decision: Decision) {
    if (state.kind !== 'ready') return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await apiRequest(
        '/api/invitations/decision',
        'POST',
        outcome,
        { token: state.token, decision },
      );
      if (sessionStorage.getItem(storageKey) !== state.token) return;
      sessionStorage.removeItem(storageKey);
      if (result.status === 'ACCEPTED') {
        router.replace('/teams/' + result.teamId);
        router.refresh();
      } else {
        setState({ kind: 'rejected' });
      }
    } catch (failure) {
      if (sessionStorage.getItem(storageKey) !== state.token) return;
      if (failure instanceof AuthRequestError && failure.status === 410) {
        sessionStorage.removeItem(storageKey);
        setState({
          kind: 'error',
          message: errorMessage(failure),
          switchAccount: false,
        });
      } else {
        if (decision === 'REJECTED') throw failure;
        setError(errorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === 'loading')
    return (
      <p role="status" className="text-sm text-quiet">
        Checking invitation…
      </p>
    );
  if (state.kind === 'missing')
    return (
      <p className="text-sm text-quiet">
        Open the invitation link from your email.
      </p>
    );
  if (state.kind === 'sign-in')
    return (
      <div className="grid gap-4">
        <p className="text-sm text-quiet">
          Continue with the email address that received the invitation.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href={loginLink} className={textLink}>
            Sign in
          </Link>
          <Link href={registerLink} className={textLink}>
            Create an account
          </Link>
        </div>
      </div>
    );
  if (state.kind === 'error')
    return (
      <div className="grid gap-4">
        <FormNotice error={error ?? state.message} />
        {state.switchAccount && (
          <ConfirmAction
            intent="switchAccount"
            label="Use a different account"
            confirmLabel="Sign out"
            details="Sign out of this browser and sign in with the email address that received the invitation."
            action={async () => {
              await authRequest('logout', 'POST', z.null());
              router.replace(loginLink);
              router.refresh();
            }}
          />
        )}
      </div>
    );
  if (state.kind === 'rejected')
    return (
      <div className="grid gap-4">
        <FormNotice success="Invitation declined." />
        <Link href="/teams" className={textLink}>
          View your teams
        </Link>
      </div>
    );
  return (
    <div className="grid gap-4">
      <FormNotice error={error} />
      <p className="text-sm text-secondary">
        Join <strong>{state.invitation.teamName}</strong> as{' '}
        <strong>{roleLabel[state.invitation.role]}</strong>.
      </p>
      <p className="text-sm text-quiet">
        Expires {formatDate(state.invitation.expiresAt)}.
      </p>
      <div className="flex flex-wrap gap-4">
        <AuthButton
          variant="positive"
          type="button"
          disabled={busy}
          onClick={() => void decide('ACCEPTED')}
        >
          Accept invitation
        </AuthButton>
        <ConfirmAction
          intent="decline"
          label="Decline invitation"
          details={`Decline the invitation to ${state.invitation.teamName}? You’ll need a new invitation to join later.`}
          disabled={busy}
          action={() => decide('REJECTED')}
        />
      </div>
    </div>
  );
}
