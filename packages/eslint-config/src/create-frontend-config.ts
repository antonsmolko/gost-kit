import { resolve } from 'node:path';
import type { Linter } from 'eslint';
import globals from 'globals';
import ts from 'typescript-eslint';
import type { ConfigOptions } from './types/config-options';

/** Environment and semantic exceptions; framework adapters append after parser layers. */
export const createFrontendConfig = ({
  common,
  tsconfigRootDir,
  project = {},
}: ConfigOptions): Linter.Config[] => {
  const source = project.source ?? ['src/**/*.{ts,svelte}'];
  const tests = project.tests ?? ['src/**/*.test.ts', 'src/setupTests.ts'];
  const generated = project.generated ?? [];
  const authored = {
    files: source,
    ignores: generated,
  };
  const nodeRestrictions = [
    'process',
    'Buffer',
    '__dirname',
    '__filename',
    'module',
    'require',
  ].map((name) => {
    return {
      name,
      message: 'Node globals are not available in browser source.',
    };
  });
  const testRestrictions = Object.keys(globals.vitest).map((name) => {
    return {
      name,
      message: 'Vitest globals are only available in test files.',
    };
  });
  const layers: Linter.Config[] = [
    {
      name: 'gost/frontend/ignores',
      ignores: [
        '**/.agents/**',
        '**/.claude/**',
        '**/.superpowers/**',
        ...(project.ignores ?? []),
      ],
    },
    {
      name: 'gost/frontend/typed-project',
      files: ['**/*.{ts,tsx,mts,cts,svelte}'],
      languageOptions: {
        parserOptions: {
          tsconfigRootDir,
          projectService: project.typescript ?? true,
        },
      },
      rules: { '@typescript-eslint/no-unnecessary-condition': 'error' },
    },
    {
      ...ts.configs.disableTypeChecked,
      name: 'gost/frontend/javascript',
      files: ['**/*.{js,jsx,mjs,cjs}'],
    },
    {
      name: 'gost/frontend/browser',
      files: project.browser ?? source,
      languageOptions: { globals: globals.browser },
      rules: { 'no-restricted-globals': ['error', ...nodeRestrictions] },
    },
    {
      name: 'gost/frontend/application',
      files: source,
      ignores: tests,
      rules: {
        'no-restricted-globals': [
          'error',
          ...nodeRestrictions,
          ...testRestrictions,
        ],
      },
    },
    {
      name: 'gost/frontend/tests',
      files: tests,
      languageOptions: { globals: globals.vitest },
    },
    {
      name: 'gost/frontend/node',
      files: project.node ?? [
        '*.config.{js,ts}',
        'e2e/**/*.ts',
        'eslint.config.ts',
        'scripts/**/*.{js,mjs,cjs,ts}',
      ],
      languageOptions: { globals: globals.node },
    },
    {
      name: 'gost/frontend/maintainability',
      ...authored,
      rules: {
        complexity: ['warn', 10],
        'func-style': ['error', 'expression', { allowArrowFunctions: true }],
        'max-depth': ['warn', 4],
        'max-lines-per-function': [
          'warn',
          {
            max: 80,
            skipBlankLines: true,
            skipComments: true,
          },
        ],
        'max-params': ['warn', 4],
        'no-console': ['error', { allow: ['warn', 'error'] }],
        'no-implicit-coercion': 'error',
        'no-warning-comments': [
          'warn',
          {
            terms: ['todo', 'fixme'],
            location: 'start',
          },
        ],
        'prefer-template': 'error',
      },
    },
  ];

  if (project.defaultExports?.length) {
    layers.push({
      name: 'gost/frontend/default-exports',
      files: project.defaultExports,
      rules: { 'import-x/no-default-export': 'off' },
    });
  }

  if (project.iteration?.length) {
    layers.push({
      name: 'gost/frontend/iteration',
      files: project.iteration,
      rules: { 'no-restricted-syntax': 'off' },
    });
  }

  if (project.sequentialAsync?.length) {
    layers.push({
      name: 'gost/frontend/sequential-async',
      files: project.sequentialAsync,
      rules: { 'no-await-in-loop': 'off' },
    });
  }

  Object.entries(project.mutableCounters ?? {}).forEach(([file, names]) => {
    layers.push({
      name: `gost/frontend/counters/${file}`,
      files: [file],
      rules: {
        'no-param-reassign': [
          'error',
          {
            props: true,
            ignorePropertyModificationsFor: names,
          },
        ],
      },
    });
  });

  if (common || project.guard) {
    layers.push({
      name: 'gost/frontend/guard',
      files: source,
      ignores: [
        ...generated,
        ...tests,
        ...(project.guard ? [project.guard.implementation] : []),
      ],
      rules: {
        'gost/prefer-guard': [
          'error',
          {
            checks: 'all',
            ...(project.guard && {
              source: project.guard.source,
              implementation: resolve(
                tsconfigRootDir,
                project.guard.implementation,
              ),
            }),
            reportUnsafe: true,
          },
        ],
      },
    });
  }

  if (project.guard) {
    layers.push({
      name: 'gost/frontend/guard-implementation',
      files: [project.guard.implementation],
      rules: { 'gost/prefer-guard': 'off' },
    });
  }

  if (generated.length) {
    layers.push({
      ...ts.configs.disableTypeChecked,
      name: 'gost/frontend/generated',
      files: generated,
    });
  }

  return layers;
};
