import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { apiOrigin } from '../features/auth/endpoints';
import { themeCookie, themePreference } from '../features/theme/preference';
import { ThemeProvider } from '../features/theme/theme-control';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'TeamFlow', template: '%s · TeamFlow' },
  description: 'Project and task management for student teams.',
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const theme = themePreference((await cookies()).get(themeCookie)?.value);
  return (
    <html lang="en" data-theme={theme}>
      {apiOrigin && (
        <head>
          <link
            rel="preconnect"
            href={apiOrigin}
            crossOrigin="use-credentials"
          />
        </head>
      )}
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <ThemeProvider initialTheme={theme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
