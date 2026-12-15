import { fileURLToPath } from 'node:url';

export default {
  agentRules: false,
  experimental: { agentUpgrade: false },
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  poweredByHeader: false,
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
