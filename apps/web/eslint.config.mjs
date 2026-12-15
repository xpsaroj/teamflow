import eslint from '@eslint/js';
import next from '@next/eslint-plugin-next';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(globalIgnores(['.next/**', 'next-env.d.ts']), {
  files: ['**/*.{ts,tsx}'],
  extends: [eslint.configs.recommended, tseslint.configs.strictTypeChecked],
  languageOptions: {
    parserOptions: {
      projectService: true,
      tsconfigRootDir: import.meta.dirname,
    },
  },
  plugins: { '@next/next': next },
  rules: next.configs['core-web-vitals'].rules,
});
