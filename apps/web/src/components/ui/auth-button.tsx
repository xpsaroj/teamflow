import type { ComponentProps } from 'react';

export const primaryLink =
  'inline-flex min-h-10 items-center justify-center rounded-md bg-cyan-900 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-900';
export const textLink =
  'text-sm font-medium text-cyan-900 underline decoration-slate-400 underline-offset-3 hover:decoration-current';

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
        className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900"
      >
        {error}
      </p>
    );
  if (success)
    return (
      <p
        role="status"
        className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
      >
        {success}
      </p>
    );
}
