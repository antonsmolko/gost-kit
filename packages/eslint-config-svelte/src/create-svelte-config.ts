import type { Linter } from 'eslint';
import {
  createConfig,
  applyConfigProfiles,
  createTypeScriptPolicy,
  type ConfigOptions,
} from '@gost-kit/eslint-config';
import svelte from 'eslint-plugin-svelte';
import ts from 'typescript-eslint';
import { svelteRules } from './rules';
import { adaptStatementPadding } from './adapt-statement-padding';

export const createSvelteConfig = async (
  options: ConfigOptions,
): Promise<Linter.Config[]> => {
  const { tsconfigRootDir, common } = options;
  const shared = createConfig({
    tsconfigRootDir,
    common,
  });
  const policy = createTypeScriptPolicy({
    tsconfigRootDir,
    common,
  });

  const components = (options.project?.source ?? ['src/**/*.{ts,svelte}']).map(
    (pattern) => {
      return [pattern, '**/*.svelte'];
    },
  );

  const layers: Linter.Config[] = [
    {
      name: 'gost-svelte/ignores',
      ignores: ['**/.svelte-kit/**'],
    },
    ...shared,
    ...svelte.configs.base,
    ...svelte.configs.prettier,
    {
      name: 'gost-svelte/typescript-project',
      files: ['**/*.{ts,tsx,mts,cts}', '**/*.svelte'],
      languageOptions: { parserOptions: { extraFileExtensions: ['.svelte'] } },
    },
    {
      name: 'gost-svelte/typescript-runes',
      files: ['**/*.svelte.ts'],
      languageOptions: { parser: ts.parser },
    },
    {
      name: 'gost-svelte/component-typescript',
      files: ['**/*.svelte'],
      plugins: policy.plugins,
      rules: policy.rules,
      languageOptions: {
        parserOptions: {
          parser: ts.parser,
          projectService: true,
          tsconfigRootDir,
          extraFileExtensions: ['.svelte'],
        },
      },
    },
    {
      name: 'gost-svelte/architecture',
      files: ['**/*.svelte', '**/*.svelte.ts'],
      rules: {
        'gost/require-feature-state-selector': 'error',
        'gost/require-presenter': 'off',
        'gost/ready-boolean-condition': 'off',
      },
    },
    {
      name: 'gost-svelte/selected-rules',
      files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
      rules: svelteRules,
    },
  ];

  if (options.profiles?.includes('frontend')) {
    layers.push({
      name: 'gost-svelte/frontend/maintainability',
      files: components,
      rules: {
        'svelte/max-lines-per-block': [
          'warn',
          {
            script: 200,
            template: 250,
            skipBlankLines: true,
            skipComments: true,
          },
        ],
      },
    });
  }

  return applyConfigProfiles(options, layers.map(adaptStatementPadding), [
    ...svelte.configs['flat/recommended'],
    {
      name: 'gost-svelte/frontend/syntax',
      files: ['**/*.svelte', '**/*.svelte.ts'],
      languageOptions: {
        parserOptions: {
          parser: ts.parser,
          extraFileExtensions: ['.svelte'],
        },
      },
    },
    {
      name: 'gost-svelte/frontend/correctness',
      files: components,
      rules: {
        'svelte/no-target-blank': 'error',
        'svelte/prefer-const': 'error',
      },
    },
  ]);
};
