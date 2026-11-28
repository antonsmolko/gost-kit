import type { Linter } from 'eslint';
import { createSvelteConfig } from '@gost-kit/eslint-config-svelte';
import globals from 'globals';

export const createProjectConfig = async (
  root: string,
  { common = false }: { common?: boolean } = {},
): Promise<Linter.Config[]> => {
  return [
    ...(await createSvelteConfig({
      tsconfigRootDir: root,
      common,
    })),
    {
      files: ['src/**/*.svelte'],
      rules: {
        'gost/no-component-state': 'error',
        'gost/single-intent-dispatch': 'error',
        'gost/require-presenter': 'error',
        'gost/ready-boolean-condition': 'error',
      },
    },
    {
      files: [
        '**/*.{js,mjs,cjs}',
        '**/*.config.ts',
        '**/scripts/**/*.ts',
        '**/*.test.ts',
        '**/e2e/**/*.ts',
      ],
      languageOptions: { globals: globals.node },
    },
    {
      files: ['**/src/**/*.svelte', '**/src/**/*.svelte.ts'],
      languageOptions: { globals: globals.browser },
    },
  ];
};
