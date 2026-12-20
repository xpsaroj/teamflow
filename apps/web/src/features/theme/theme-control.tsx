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

export function ThemeControl({ compact = false }: { compact?: boolean }) {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('ThemeControl requires ThemeProvider');
  const Icon = options[theme.preference].icon;

  return (
    <label className="relative inline-flex w-fit items-center">
      <span className="sr-only">{compact ? 'Quick theme' : 'Color theme'}</span>
      <Icon
        aria-hidden="true"
        size={compact ? 17 : 19}
        className="pointer-events-none absolute left-2.5 text-accent"
      />
      <select
        value={theme.preference}
        onChange={(event) => {
          theme.update(themePreference(event.target.value));
        }}
        className={
          'min-h-10 cursor-pointer appearance-none rounded-md border border-line bg-surface text-sm font-medium hover:bg-subtle ' +
          (compact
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
      <ChevronDown
        aria-hidden="true"
        size={14}
        className="pointer-events-none absolute right-2 text-quiet"
      />
    </label>
  );
}
