import type { ComponentProps } from 'react';

export const primaryLink =
  'inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
export const textLink =
  'text-sm font-medium text-accent underline decoration-control underline-offset-3 hover:decoration-current';

export function AuthButton({
  className = '',
  type = 'submit',
  ...props
}: ComponentProps<'button'>) {
  return (
    <button
      {...props}
      type={type}
      className={primaryLink + ' disabled:opacity-60 ' + className}
    />
  );
}

export function FormNotice({
  error,
  success,
}: {
  error?: string;
  success?: string;
}) {
  if (error)
    return (
      <p
        role="alert"
        className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
      >
        {error}
      </p>
    );
  if (success)
    return (
      <p
        role="status"
        className="rounded-md bg-success-soft px-3 py-2 text-sm text-success"
      >
        {success}
      </p>
    );
}
