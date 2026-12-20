'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  AuthButton,
  FormNotice,
  textLink,
} from '../../components/ui/auth-button';
import { FormField } from '../../components/ui/form-field';
import { authRequest, errorMessage } from './auth-api';
import {
  currentPasswordField,
  emailField,
  newPasswordField,
} from './contracts';

const emailSchema = z.object({ email: emailField });
const passwordSchema = z
  .object({
    currentPassword: z.string().optional(),
    password: newPasswordField,
    confirm: z.string(),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    error: 'Passwords must match',
  });

export function ForgotPasswordForm() {
  const [feedback, setFeedback] = useState<{
    error?: string;
    success?: string;
  }>({});
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
  });
  const submit = handleSubmit(async (input) => {
    setFeedback({});
    try {
      await authRequest('forgot-password', 'POST', z.null(), input);
      setFeedback({
        success:
          'If an account exists for that email, you’ll receive a reset link.',
      });
    } catch (error) {
      setFeedback({ error: errorMessage(error) });
    }
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <FormNotice {...feedback} />
      <FormField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        {...register('email')}
        error={errors.email?.message}
      />
      <AuthButton disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Send reset link'}
      </AuthButton>
      <Link href="/login" className={textLink}>
        Back to sign in
      </Link>
    </form>
  );
}

export function PasswordForm({ mode }: { mode: 'reset' | 'change' }) {
  const router = useRouter();
  const resetting = mode === 'reset';
  const [token, setToken] = useState<string | null>();
  const [failure, setFailure] = useState<string>();
  const schema = passwordSchema.superRefine(({ currentPassword }, ctx) => {
    if (
      !resetting &&
      !currentPasswordField.safeParse(currentPassword).success
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['currentPassword'],
        message: 'Enter your current password',
      });
    }
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (!resetting) return;
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    setToken((previous) => fragment.get('token') ?? previous ?? null);
    if (window.location.hash)
      window.history.replaceState(null, '', window.location.pathname);
  }, [resetting]);

  const submit = handleSubmit(async ({ currentPassword, password }) => {
    setFailure(undefined);
    try {
      await authRequest(
        resetting ? 'reset-password' : 'change-password',
        'POST',
        z.null(),
        resetting ? { token, password } : { currentPassword, password },
      );
      router.replace('/login?password=updated');
      router.refresh();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  });

  if (resetting && token === undefined)
    return (
      <p role="status" className="text-sm text-quiet">
        Opening your reset link…
      </p>
    );
  if (resetting && !token) {
    return (
      <div className="grid gap-4">
        <FormNotice error="Open the link from your password reset email." />
        <Link href="/forgot-password" className={textLink}>
          Request a reset link
        </Link>
      </div>
    );
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <FormNotice error={failure} />
      {!resetting && (
        <FormField
          id="current-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          {...register('currentPassword')}
          error={errors.currentPassword?.message}
        />
      )}
      <FormField
        id="new-password"
        label="New password"
        hint="Use at least 15 characters."
        type="password"
        autoComplete="new-password"
        {...register('password')}
        error={errors.password?.message}
      />
      <FormField
        id="confirm-password"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        {...register('confirm')}
        error={errors.confirm?.message}
      />
      <p className="text-sm text-quiet">
        Changing your password signs you out on all devices.
      </p>
      <AuthButton disabled={isSubmitting} className="sm:justify-self-start">
        {isSubmitting ? 'Saving…' : 'Update password'}
      </AuthButton>
    </form>
  );
}
