import { fileURLToPath } from 'node:url';

export default {
  agentRules: false,
  experimental: { agentUpgrade: false },
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  poweredByHeader: false,
};
