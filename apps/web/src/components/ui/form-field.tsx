import type { ComponentProps } from 'react';

import { PasswordInput } from './password-input';
export const controlStyle = 'form-control';

type FormFieldProps = ComponentProps<'input'> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export function FormField({
  id,
  label,
  error,
  hint,
  className = '',
  'aria-describedby': describedBy,
  ...input
}: FormFieldProps) {
  const descriptions = [
    describedBy,
    error ? id + '-error' : hint ? id + '-hint' : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  const props = {
    ...input,
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': descriptions || undefined,
    className: controlStyle + ' ' + className,
  };
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {input.type === 'password' ? (
        <PasswordInput {...props} label={label} />
      ) : (
        <input {...props} />
      )}
      {error ? (
        <p id={id + '-error'} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={id + '-hint'} className="text-xs leading-5 text-quiet">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function DescriptionField({
  id,
  error,
  optional = false,
  ...input
}: ComponentProps<'textarea'> & {
  id: string;
  error?: string;
  optional?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        Description
        {optional && (
          <span className="font-normal text-quiet"> (optional)</span>
        )}
      </label>
      <textarea
        {...input}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined}
        className={controlStyle}
      />
      {error && (
        <p id={id + '-error'} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
