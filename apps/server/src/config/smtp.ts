import type SMTPTransport from 'nodemailer/lib/smtp-transport';

export function smtpConfiguration(production: boolean): {
  options: SMTPTransport.Options;
  from: string;
} {
  const host = process.env.SMTP_HOST || (production ? '' : 'mailpit');
  const port = Number(process.env.SMTP_PORT || (production ? 587 : 1025));
  const mode = process.env.SMTP_TLS || (production ? 'starttls' : 'none');
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const from =
    process.env.SMTP_FROM ||
    (production ? '' : 'TeamFlow <no-reply@example.test>');

  if (
    !host ||
    !from ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    !['none', 'starttls', 'tls'].includes(mode) ||
    (production && mode === 'none') ||
    Boolean(user) !== Boolean(pass)
  ) {
    throw new Error('Invalid SMTP configuration');
  }

  return {
    from,
    options: {
      host,
      port,
      secure: mode === 'tls',
      requireTLS: mode === 'starttls',
      ignoreTLS: mode === 'none',
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
      auth: user && pass ? { user, pass } : undefined,
      disableFileAccess: true,
      disableUrlAccess: true,
    },
  };
}
