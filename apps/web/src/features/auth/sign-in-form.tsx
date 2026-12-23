'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { FormField } from '../../components/ui/form-field';
import { authRequest, AuthRequestError, errorMessage } from './auth-api';
import { withDestination } from './destinations';
import {
  currentPasswordField,
  emailField,
  nameField,
  newPasswordField,
  profileSchema,
} from './contracts';

const subscribe = () => () => undefined;
const clientReady = () => true;
const serverPending = () => false;

const fields = z.object({
  name: z.string().optional(),
  email: emailField,
  password: currentPasswordField,
});

export function SignInForm({
  proof,
  notice,
  destination = '/dashboard',
}: {
  proof?: { email: string; token: string; existing: boolean };
  notice?: string;
  destination?: string;
}) {
  const registering = proof && !proof.existing;
  const ready = useSyncExternalStore(subscribe, clientReady, serverPending);
  const schema = fields.superRefine(({ name, password }, ctx) => {
    if (!registering) return;
    const displayName = nameField.safeParse(name ?? '');
    const secret = newPasswordField.safeParse(password);
    if (!displayName.success)
      ctx.addIssue({
        code: 'custom',
        path: ['name'],
        message: displayName.error.issues[0]?.message ?? 'Enter your name',
      });
    if (!secret.success)
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: secret.error.issues[0]?.message ?? 'Enter a stronger password',
      });
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof fields>>({
    resolver: zodResolver(schema),
    defaultValues: { email: proof?.email },
  });
  const [verificationNotice, setVerificationNotice] = useState<string>();
  const [failure, setFailure] = useState<string>();

  const submit = handleSubmit(async ({ name, email, password }) => {
    setFailure(undefined);
    setVerificationNotice(undefined);
    try {
      await authRequest(
        registering ? 'register' : 'login',
        'POST',
        profileSchema,
        {
          ...(registering ? { name } : {}),
          email,
          password,
          token: proof?.token,
        },
      );
      window.location.replace(destination);
    } catch (error) {
      if (
        !proof &&
        error instanceof AuthRequestError &&
        error.code === 'EMAIL_VERIFICATION_REQUIRED'
      )
        setVerificationNotice(error.message);
      else setFailure(errorMessage(error));
    }
  });

  return (
    <>
      <form
        className="grid gap-4"
        method="post"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <FormNotice error={failure} success={verificationNotice ?? notice} />
        {registering && (
          <FormField
            id="name"
            label="Name"
            disabled={!ready}
            autoComplete="name"
            maxLength={80}
            {...register('name')}
            error={errors.name?.message}
          />
        )}
        {proof && (
          <p className="flex items-center gap-2 text-sm font-semibold text-success">
            <MailCheck aria-hidden="true" size={18} />
            Email confirmed
          </p>
        )}
        <FormField
          id="email"
          readOnly={Boolean(proof)}
          placeholder="you@example.com"
          label="Email"
          disabled={!ready}
          type="email"
          autoComplete="email"
          {...register('email')}
          error={errors.email?.message}
        />
        <FormField
          id="password"
          label="Password"
          hint={registering ? 'Use at least 15 characters.' : undefined}
          disabled={!ready}
          type="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          {...register('password')}
          error={errors.password?.message}
        />
        {!registering && (
          <Link
            href="/forgot-password"
            className={textLink + ' w-fit justify-self-end'}
          >
            Forgot password?
          </Link>
        )}
        <AuthButton disabled={!ready || isSubmitting}>
          {isSubmitting
            ? 'Please wait…'
            : registering
              ? 'Create account'
              : 'Sign in'}
        </AuthButton>
      </form>
      {!proof?.existing && (
        <p className="mt-5 text-sm text-quiet">
          {proof ? 'Already have an account? ' : 'New to TeamFlow? '}
          <Link
            href={withDestination(proof ? '/login' : '/register', destination)}
            className={textLink}
          >
            {proof ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      )}
    </>
  );
}
