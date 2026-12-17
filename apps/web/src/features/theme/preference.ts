export const themeCookie = 'teamflow-theme';
export const themeOptions = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof themeOptions)[number];

export function themePreference(value: string | undefined): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}
