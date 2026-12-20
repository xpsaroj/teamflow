'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';

export function PasswordInput({
  className = '',
  label,
  ...input
}: ComponentProps<'input'> & { label: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative min-w-0">
      <input
        {...input}
        type={visible ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="none"
        className={className + ' pr-12'}
      />
      <button
        type="button"
        aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        aria-controls={input.id}
        disabled={input.disabled}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-quiet hover:text-ink focus-visible:-outline-offset-4"
        onClick={() => {
          setVisible(!visible);
        }}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
