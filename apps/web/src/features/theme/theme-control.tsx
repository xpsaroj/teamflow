'use client';

import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  themeCookie,
  themeOptions,
  themePreference,
  type ThemePreference,
} from './preference';

const ThemeContext = createContext<{
  preference: ThemePreference;
  update: (value: ThemePreference) => void;
} | null>(null);

export function ThemeProvider({
  initialTheme,
  children,
}: {
  initialTheme: ThemePreference;
  children: ReactNode;
}) {
  const [preference, setPreference] = useState(initialTheme);

  function update(value: ThemePreference) {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${themeCookie}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    document.documentElement.dataset.theme = value;
    setPreference(value);
  }

  return (
    <ThemeContext.Provider value={{ preference, update }}>
      {children}
    </ThemeContext.Provider>
  );
}

const options = {
  system: { label: 'System', icon: Monitor },
  light: { label: 'Light', icon: Sun },
  dark: { label: 'Dark', icon: Moon },
};

export function ThemeControl({
  compact = false,
  sidebar,
}: {
  compact?: boolean;
  sidebar?: 'expanded' | 'collapsed';
}) {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('ThemeControl requires ThemeProvider');
  const Icon = options[theme.preference].icon;

  return (
    <label
      className={
        'relative inline-flex items-center ' + (sidebar ? 'w-full' : 'w-fit')
      }
    >
      <span className="sr-only">
        {compact || sidebar ? 'Quick theme' : 'Color theme'}
      </span>
      <Icon
        aria-hidden="true"
        size={sidebar ? 20 : compact ? 17 : 19}
        className={
          'pointer-events-none absolute ' +
          (sidebar ? 'left-3 text-secondary' : 'left-2.5 text-accent')
        }
      />
      {sidebar === 'expanded' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-11 text-sm font-semibold text-secondary"
        >
          Appearance
        </span>
      )}
      <select
        value={theme.preference}
        onChange={(event) => {
          theme.update(themePreference(event.target.value));
        }}
        className={
          'min-h-10 cursor-pointer appearance-none rounded-md border border-line bg-surface text-sm font-medium hover:bg-subtle ' +
          (sidebar
            ? 'h-11 w-full min-w-0 rounded-lg border-transparent! text-transparent hover:bg-muted'
            : compact
              ? 'w-14 pl-9 text-transparent border-transparent! bg-transparent! hover:bg-muted!'
              : 'min-h-11 min-w-36 rounded-[.625rem] border-control pr-9 pl-9 text-ink')
        }
      >
        {themeOptions.map((option) => (
          <option key={option} value={option} className="bg-surface text-ink">
            {options[option].label}
          </option>
        ))}
      </select>
      {sidebar !== 'collapsed' && (
        <ChevronDown
          aria-hidden="true"
          size={14}
          className="pointer-events-none absolute right-2 text-quiet"
        />
      )}
    </label>
  );
}
