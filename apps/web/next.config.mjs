import { fileURLToPath } from 'node:url';

// On Vercel only the public web hostname is needed. Bake the same API
// origin into both browser and Server Component bundles.
const domain = process.env.APP_DOMAIN;
if (
  (process.env.VERCEL || domain) &&
  (!domain || !/^[a-z0-9-]+(?:\.[a-z0-9-]+){2,}$/.test(domain))
) {
  throw new Error(
    'Set APP_DOMAIN to the bare, dedicated TeamFlow web hostname',
  );
}
const apiOrigin = domain ? 'https://api.' + domain : '';

export default {
  env: { NEXT_PUBLIC_TEAMFLOW_API: apiOrigin },
  agentRules: false,
  experimental: { agentUpgrade: false },
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    if (apiOrigin) return [];
    return [
      {
        source: '/realtime/socket',
        destination: 'http://server:4000/realtime/socket',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Content-Security-Policy',
            value:
              "base-uri 'self'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
          },
        ],
      },
    ];
  },
};
