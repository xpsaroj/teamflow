import type { ComponentProps } from 'react';

export const controlStyle =
  'min-h-10 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base sm:text-sm text-ink placeholder:text-quiet aria-invalid:border-danger focus-visible:outline-2 focus-visible:outline-focus';

type FormFieldProps = ComponentProps<'input'> & {
  id: string;
  label: string;
  error?: string;
};

export function FormField({
  id,
  label,
  error,
  className = '',
  'aria-describedby': describedBy,
  ...input
}: FormFieldProps) {
  const descriptions = [describedBy, error ? id + '-error' : undefined]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-secondary">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptions || undefined}
        className={controlStyle + ' ' + className}
      />
      {error && (
        <p id={id + '-error'} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
