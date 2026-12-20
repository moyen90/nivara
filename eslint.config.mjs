import { fileURLToPath } from 'node:url';
import nextPlugin from '@next/eslint-plugin-next';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const webRoot = fileURLToPath(new URL('./apps/web/', import.meta.url));

export default tseslint.config(
  ...tseslint.configs.recommended,
  {
    ignores: [
      '**/.next/**',
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/next-env.d.ts',
    ],
  },
  {
    plugins: {
      '@next/next': nextPlugin,
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    settings: {
      next: {
        rootDir: webRoot,
      },
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
    },
  },
  {
    files: [
      'apps/api/**/*.{ts,tsx}',
      'apps/worker/**/*.{ts,tsx}',
      'packages/**/*.{ts,tsx}',
    ],
    languageOptions: {
      globals: globals.node,
    },
  },
);
