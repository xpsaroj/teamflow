import type { ComponentProps } from 'react';

type FormFieldProps = ComponentProps<'input'> & {
  id: string;
  label: string;
  error?: string;
};

export function FormField({ id, label, error, ...input }: FormFieldProps) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined}
        className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-800"
      />
      {error && (
        <p id={id + '-error'} className="text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
