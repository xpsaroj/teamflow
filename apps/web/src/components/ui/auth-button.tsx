import { CircleAlert, CircleCheck } from 'lucide-react';
import type { ComponentProps } from 'react';

const variants = {
  primary: 'ui-action-primary',
  secondary: 'ui-action-secondary',
  quiet: 'ui-action-quiet',
  danger: 'ui-action-danger',
  remove: 'ui-action-remove',
  destructive: 'ui-action-destructive',
  positive: 'ui-action-positive',
  warning: 'ui-action-warning',
};
export const primaryLink = 'ui-action ' + variants.primary;
export const secondaryButton = 'ui-action ' + variants.secondary;
export const textLink =
  'text-sm font-semibold text-accent underline decoration-control underline-offset-3 hover:decoration-current';

export function AuthButton({
  className = '',
  type = 'submit',
  variant = 'primary',
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof variants }) {
  return (
    <button
      {...props}
      type={type}
      className={'ui-action ' + variants[variant] + ' ' + className}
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
  if (!error && !success) return null;
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <p
      role={error ? 'alert' : 'status'}
      className={
        'flex min-w-0 items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm font-medium ' +
        (error ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success')
      }
    >
      <Icon aria-hidden="true" className="mt-0.5 shrink-0" size={17} />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {error || success}
      </span>
    </p>
  );
}
