'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { FormField } from '../../components/ui/form-field';
import { authRequest, errorMessage } from './auth-api';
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
  mode,
  notice,
  destination = '/dashboard',
}: {
  mode: 'login' | 'register';
  notice?: string;
  destination?: string;
}) {
  const registering = mode === 'register';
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
  } = useForm<z.infer<typeof fields>>({ resolver: zodResolver(schema) });
  const [failure, setFailure] = useState<string>();

  const submit = handleSubmit(async ({ name, email, password }) => {
    setFailure(undefined);
    try {
      await authRequest(
        mode,
        'POST',
        profileSchema,
        registering ? { name, email, password } : { email, password },
      );
      window.location.replace(destination);
    } catch (error) {
      setFailure(errorMessage(error));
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
        <FormNotice error={failure} success={notice} />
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
        <FormField
          id="email"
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
      <p className="mt-5 text-sm text-quiet">
        {registering ? 'Already have an account? ' : 'New to TeamFlow? '}
        <Link
          href={withDestination(
            registering ? '/login' : '/register',
            destination,
          )}
          className={textLink}
        >
          {registering ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </>
  );
}
