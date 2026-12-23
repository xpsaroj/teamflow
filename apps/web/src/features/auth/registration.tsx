'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck, Send } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { FormField } from '../../components/ui/form-field';
import { authRequest, errorMessage } from './auth-api';
import { emailField } from './contracts';
import { invitationKey, withDestination } from './destinations';
import { SignInForm } from './sign-in-form';

const emailSchema = z.object({ email: emailField });
const preview = z.object({ email: emailField, existing: z.boolean() });
const heading = 'mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl';

type Step =
  | { kind: 'loading' }
  | { kind: 'request'; error?: string }
  | { kind: 'finish'; proof: z.infer<typeof preview> & { token: string } };

export function Registration({ destination }: { destination: string }) {
  const [step, setStep] = useState<Step>({ kind: 'loading' });
  const initialToken = useRef<string | null>(null);

  useEffect(() => {
    let latest = 0;
    async function inspect() {
      const current = ++latest;
      const { hash, pathname, search } = window.location;
      if (hash) {
        initialToken.current = new URLSearchParams(hash.slice(1)).get('token');
        history.replaceState(history.state, '', pathname + search);
      }
      const token =
        initialToken.current ??
        (destination === '/invitations'
          ? sessionStorage.getItem(invitationKey)
          : null);
      if (!token) {
        setStep({ kind: 'request' });
        return;
      }
      setStep({ kind: 'loading' });
      try {
        const result = await authRequest(
          'verification/preview',
          'POST',
          preview,
          { token },
        );
        if (current === latest)
          setStep({ kind: 'finish', proof: { ...result, token } });
      } catch (error) {
        if (current === latest)
          setStep({ kind: 'request', error: errorMessage(error) });
      }
    }
    function openLink() {
      void inspect();
    }
    openLink();
    window.addEventListener('hashchange', openLink);
    return () => {
      latest++;
      window.removeEventListener('hashchange', openLink);
    };
  }, [destination]);

  if (step.kind === 'loading')
    return (
      <p role="status" className="text-sm text-quiet">
        Checking your signup details…
      </p>
    );
  if (step.kind === 'finish')
    return (
      <>
        <h1 className={heading}>
          {step.proof.existing
            ? 'Sign in to verify your email'
            : 'Create an account'}
        </h1>
        <SignInForm proof={step.proof} destination={destination} />
      </>
    );
  return <RequestLink destination={destination} initialError={step.error} />;
}

function RequestLink({
  destination,
  initialError,
}: {
  destination: string;
  initialError?: string;
}) {
  const [sent, setSent] = useState<string>();
  const [failure, setFailure] = useState(initialError);
  const [remaining, setRemaining] = useState(0);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
  });
  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => {
      setRemaining(remaining - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [remaining]);

  const submit = handleSubmit(async ({ email }) => {
    setFailure(undefined);
    try {
      await authRequest('verification', 'POST', z.null(), { email });
      setSent(email);
      setRemaining(60);
    } catch (error) {
      setFailure(errorMessage(error));
    }
  });
  return (
    <>
      {sent && (
        <MailCheck size={32} className="mb-4 text-success" aria-hidden="true" />
      )}
      <h1 className={heading}>
        {sent ? 'Check your inbox' : 'Create an account'}
      </h1>
      <form
        className="grid gap-4"
        method="post"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <FormNotice error={failure} />
        {sent ? (
          <>
            <p
              role="status"
              className="text-sm leading-6 text-quiet [overflow-wrap:anywhere]"
            >
              Look for an email from TeamFlow at{' '}
              <strong className="text-ink">{sent}</strong>. Follow the link
              within 15 minutes. If you already have an account, we’ll send
              sign-in instructions.
            </p>
            <AuthButton
              variant="secondary"
              disabled={isSubmitting || remaining > 0}
            >
              {isSubmitting
                ? 'Sending…'
                : remaining
                  ? 'Resend in ' + String(remaining) + 's'
                  : 'Resend link'}
            </AuthButton>
            <button
              type="button"
              className={textLink}
              disabled={isSubmitting}
              onClick={() => {
                setSent(undefined);
                setFailure(undefined);
              }}
            >
              Use a different email
            </button>
          </>
        ) : (
          <>
            <p className="text-sm leading-6 text-quiet">
              We’ll send you a link to confirm your email. Then you can choose
              your name and password.
            </p>
            <FormField
              id="email"
              type="email"
              label="Email"
              autoComplete="email"
              placeholder="you@example.com"
              {...register('email')}
              error={errors.email?.message}
            />
            <AuthButton disabled={isSubmitting}>
              <Send size={16} aria-hidden="true" />
              {isSubmitting ? 'Sending…' : 'Send verification link'}
            </AuthButton>
          </>
        )}
      </form>
      <p className="mt-5 text-sm text-quiet">
        Already have an account?{' '}
        <Link
          className={textLink}
          href={withDestination('/login', destination)}
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
