import { afterAll, beforeAll, expect, test } from 'vitest';
import { ESLint } from 'eslint';
import boundaries from 'eslint-plugin-boundaries';
import svelte from 'eslint-plugin-svelte';
import ts from 'typescript-eslint';
import { mkdtemp, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createStoreBoundaryPolicies } from './index';
import { createStoreBoundaryPolicies as sharedPolicy } from '@gost-kit/eslint-config';

let root: string;
let eslint: ESLint;

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'gost-svelte-store-')));

  await mkdir(join(root, 'src/store'), { recursive: true });
  await writeFile(
    join(root, 'src/store/index.ts'),
    'export const useStore = () => ({});',
  );
  await writeFile(
    join(root, 'src/store/bootstrap.ts'),
    'export const bootstrap = () => ({});',
  );
  await writeFile(
    join(root, 'src/store/provider.ts'),
    'export const provideStore = () => ({});',
  );
  await writeFile(join(root, 'tsconfig.json'), '{}');

  eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      ...svelte.configs.base,
      {
        files: ['**/*.svelte'],
        languageOptions: { parserOptions: { parser: ts.parser } },
        plugins: { boundaries },
        settings: {
          'boundaries/root-path': root,
          'import/resolver': {
            typescript: { project: join(root, 'tsconfig.json') },
          },
          'boundaries/elements': [
            {
              type: 'store',
              pattern: 'src/store',
              partialMatch: false,
            },
            {
              type: 'app',
              pattern: 'src/app',
              partialMatch: false,
            },
            {
              type: 'feature',
              pattern: 'src/features/*',
              partialMatch: false,
            },
            {
              type: 'shared',
              pattern: 'src/shared',
              partialMatch: false,
            },
          ],
        },
        rules: {
          'boundaries/dependencies': [
            'error',
            {
              default: 'disallow',
              policies: createStoreBoundaryPolicies({
                store: { element: { types: 'store' } },
                publicApi: {
                  element: {
                    types: 'store',
                    fileInternalPath: 'index.ts',
                  },
                },
                stateFactory: {
                  element: {
                    types: 'store',
                    fileInternalPath: 'fc/state.ts',
                  },
                },
                fcTypes: {
                  element: {
                    types: 'store',
                    fileInternalPath: 'fc/*.ts',
                  },
                },
                bootstrap: {
                  element: {
                    types: 'store',
                    fileInternalPath: '{bootstrap,provider}.ts',
                  },
                },
                components: {
                  element: {
                    types: { anyOf: ['app', 'feature'] },
                    fileInternalPath: '**/*.svelte',
                  },
                },
                middleware: {
                  element: {
                    types: 'feature',
                    fileInternalPath: '**/*.mdw.ts',
                  },
                },
                reducers: {
                  element: {
                    types: 'feature',
                    fileInternalPath: '**/reducer.ts',
                  },
                },
                reducerTests: {
                  element: {
                    types: 'feature',
                    fileInternalPath: '**/reducer.test.ts',
                  },
                },
                compositionRoots: {
                  element: {
                    types: 'app',
                    fileInternalPath: 'assembly/**',
                  },
                },
              }),
            },
          ],
        },
      },
    ],
  });
});

afterAll(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

test('shares the policy implementation with the framework-independent config', () => {
  expect(createStoreBoundaryPolicies).toBe(sharedPolicy);
});

test.each([
  [
    'src/features/users/Profile.svelte',
    'import { useStore } from "../../store";',
    false,
  ],
  [
    'src/features/users/Profile.svelte',
    'import "../../store/bootstrap";',
    true,
  ],
  ['src/features/users/Profile.svelte', 'import "../../store/provider";', true],
  [
    'src/app/assembly/Root.svelte',
    'import "../../store/bootstrap"; import "../../store/provider";',
    false,
  ],
  ['src/app/Other.svelte', 'import "../store/bootstrap";', true],
  ['src/shared/Button.svelte', 'import "../store";', true],
])('checks Svelte imports in %s: %s', async (file, imports, rejected) => {
  const filePath = join(root, file);
  const source = `<script lang="ts">${imports}</script><div>Example</div>`;

  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, source);

  const [result] = await eslint.lintFiles([filePath]);

  expect(result.fatalErrorCount).toBe(0);
  expect(
    result.messages.some(({ ruleId }) => {
      return ruleId === 'boundaries/dependencies';
    }),
  ).toBe(rejected);
});
