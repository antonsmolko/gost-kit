import { afterAll, beforeAll, expect, test } from 'vitest';
import { ESLint, type Linter } from 'eslint';
import boundaries, { type DependenciesPolicy } from 'eslint-plugin-boundaries';
import type { StoreBoundaryOptions } from './types/store-boundary-options';
import ts from 'typescript-eslint';
import svelteParser from 'svelte-eslint-parser';
import { mkdtemp, mkdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createStoreBoundaryPolicies } from './create-store-boundary-policies';

let root: string;
let eslint: ESLint;
let settings: Linter.Config['settings'];

beforeAll(async () => {
  root = await realpath(
    await mkdtemp(join(tmpdir(), 'gost-store-boundaries-')),
  );

  const files = [
    'src/store/index.ts',
    'src/store/bootstrap.ts',
    'src/store/provider.ts',
    'src/store/factory.ts',
    'src/store/private.ts',
    'src/store/fc/state.ts',
    'src/store/fc/extra-state.ts',
    'src/store/fc/action.ts',
    'src/store/fc/effect.ts',
    'src/features/users/index.ts',
    'src/features/other/index.ts',
    'src/shared/index.ts',
    'src/app/index.ts',
    'e2e/routes.ts',
  ];

  await Promise.all(
    files.map(async (file) => {
      await mkdir(dirname(join(root, file)), { recursive: true });

      await writeFile(
        join(root, file),
        'export type RootStore = object; export const useStore = () => ({}); export const rootState = () => ({});',
      );
    }),
  );

  await writeFile(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        baseUrl: '.',
        paths: {
          $store: ['src/store/index.ts'],
          '$store/*': ['src/store/*'],
        },
      },
    }),
  );

  settings = {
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
        type: 'feature',
        pattern: 'src/features/*',
        partialMatch: false,
      },
      {
        type: 'app',
        pattern: 'src/app',
        partialMatch: false,
      },
      {
        type: 'shared',
        pattern: 'src/shared',
        partialMatch: false,
      },
      {
        type: 'test-stand',
        pattern: 'e2e',
        partialMatch: false,
      },
    ],
  };

  eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.{ts,svelte}'],
        languageOptions: { parser: ts.parser },
        plugins: { boundaries },
        settings,
        rules: {
          'boundaries/dependencies': [
            'error',
            {
              default: 'disallow',
              policies: [
                // Deliberately broad existing store allowance: the helper must narrow it.
                {
                  from: { element: { types: 'feature' } },
                  allow: { element: { types: 'store' } },
                },
                {
                  from: { element: { types: 'app' } },
                  allow: {
                    element: {
                      types: 'feature',
                      fileInternalPath: 'index.ts',
                    },
                  },
                },
                ...createStoreBoundaryPolicies({
                  store: { element: { types: 'store' } },
                  publicApi: {
                    element: {
                      types: 'store',
                      fileInternalPath: 'index.ts',
                    },
                  },
                  stateFactory: [
                    {
                      element: {
                        types: 'store',
                        fileInternalPath: 'fc/state.ts',
                      },
                    },
                    {
                      element: {
                        types: 'store',
                        fileInternalPath: 'fc/extra-state.ts',
                      },
                    },
                  ],
                  fcTypes: {
                    element: {
                      types: 'store',
                      fileInternalPath: 'fc/{action,effect,state}.ts',
                    },
                  },
                  bootstrap: {
                    element: {
                      types: 'store',
                      fileInternalPath: '{bootstrap,provider,factory}.ts',
                    },
                  },
                  // Overlap intentionally: an assembly module may also match component consumers.
                  components: {
                    element: {
                      types: { anyOf: ['feature', 'app'] },
                      fileInternalPath: '**/*.{view.ts,svelte}',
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
                      fileInternalPath: 'domain/fc/reducer{,.test}.ts',
                    },
                  },
                  reducerTests: {
                    element: {
                      types: 'feature',
                      fileInternalPath: 'domain/fc/reducer.test.ts',
                    },
                  },
                  compositionRoots: [
                    { file: { path: 'src/app/assembly/**' } },
                    { file: { path: 'e2e/composition/**' } },
                  ],
                }),
              ],
            },
          ],
        },
      },
      {
        files: ['**/*.svelte'],
        languageOptions: {
          parser: svelteParser,
          parserOptions: { parser: ts.parser },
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

const lint = async (file: string, source: string, instance = eslint) => {
  const filePath = join(root, file);

  await mkdir(dirname(filePath), { recursive: true });

  await writeFile(filePath, source);

  const [result] = await instance.lintFiles([filePath]);

  expect(result.fatalErrorCount).toBe(0);

  return result.messages.map(({ ruleId }) => {
    return ruleId;
  });
};

test.each([
  ['src/features/users/User.view.ts', 'import { useStore } from "$store";'],
  [
    'src/features/users/User.view.ts',
    'import { useStore } from "../../store";',
  ],
  [
    'src/features/users/check.mdw.ts',
    'import type { RootStore } from "$store";',
  ],
  [
    'src/features/users/check.mdw.ts',
    'import type { RootStore as MiddlewareStore } from "../../store";',
  ],
  [
    'src/features/users/domain/fc/reducer.ts',
    'import type { RootStore } from "$store/fc/state";',
  ],
  [
    'src/features/users/domain/fc/reducer.test.ts',
    'import { rootState, type RootStore } from "$store/fc/state";',
  ],
  [
    'src/features/users/domain/fc/reducer.test.ts',
    'import { rootState } from "../../../../store/fc/state";',
  ],
  [
    'src/app/assembly/setup.ts',
    'import { rootState } from "$store/fc/state"; import "$store/factory"; import "$store/provider";',
  ],
  ['src/app/assembly/App.view.ts', 'import "$store/bootstrap";'],
  ['src/app/assembly/setup.ts', 'import "$store/fc/extra-state";'],
  ['e2e/composition/setup.ts', 'import "$store/bootstrap";'],
  ['src/store/bootstrap.ts', 'import "./factory"; import "./provider";'],
  ['src/app/index.ts', 'import "../features/users";'],
])('allows %s: %s', async (file, source) => {
  expect(await lint(file, source)).toEqual([]);
});

test.each([
  ['src/features/users/User.view.ts', 'import "$store/provider";'],
  ['src/features/users/User.view.ts', 'import "../../store/factory";'],
  ['src/features/users/User.view.ts', 'import "$store/bootstrap";'],
  ['src/features/users/User.view.ts', 'import "$store/private";'],
  ['src/features/users/check.mdw.ts', 'import { useStore } from "$store";'],
  [
    'src/features/users/check.mdw.ts',
    'import { type RootStore } from "$store";',
  ],
  [
    'src/features/users/check.mdw.ts',
    'import { type RootStore, useStore } from "$store";',
  ],
  [
    'src/features/users/check.mdw.ts',
    'import type { RootStore } from "$store/private";',
  ],
  ['src/features/users/check.mdw.ts', 'import "$store/factory";'],
  [
    'src/features/users/domain/fc/reducer.ts',
    'import { rootState } from "$store/fc/state";',
  ],
  [
    'src/features/users/domain/fc/other.test.ts',
    'import { rootState } from "$store/fc/state";',
  ],
  ['src/features/users/domain/fc/reducer.test.ts', 'import "$store/provider";'],
  ['src/features/users/domain/fc/reducer.test.ts', 'import "$store/factory";'],
  ['src/app/assembly/setup.ts', 'import "$store/private";'],
  ['src/app/helper.ts', 'import "$store/bootstrap";'],
  ['src/shared/index.ts', 'import "$store";'],
  ['src/features/users/index.ts', 'import "../other";'],
  [
    'src/features/users/domain/fc/reducer.ts',
    'import "../../../../../e2e/routes";',
  ],
  ['src/store/fc/effect.ts', 'import "../../../e2e/routes";'],
])('rejects %s: %s', async (file, source) => {
  expect(await lint(file, source)).toContain('boundaries/dependencies');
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
  const messages = await lint(
    file,
    `<script lang="ts">${imports}</script><div>Example</div>`,
  );

  expect(messages.includes('boundaries/dependencies')).toBe(rejected);
});

const withPolicies = (policies: DependenciesPolicy[]) => {
  return new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.ts'],
        languageOptions: { parser: ts.parser },
        plugins: { boundaries },
        settings,
        rules: {
          'boundaries/dependencies': [
            'error',
            {
              default: 'disallow',
              policies,
            },
          ],
        },
      },
    ],
  });
};

const store = { element: { types: 'store' } };
const publicApi = {
  element: {
    types: 'store',
    fileInternalPath: 'index.ts',
  },
};
const middleware = {
  element: {
    types: 'feature',
    fileInternalPath: '**/*.mdw.ts',
  },
};
const bootstrap = {
  element: {
    types: 'store',
    fileInternalPath: 'bootstrap.ts',
  },
};
const compositionRoots = { file: { path: 'src/app/assembly/**' } };

test.each([
  [
    {},
    'src/features/users/check.mdw.ts',
    'import type { RootStore } from "$store";',
  ],
  [
    { publicApi },
    'src/features/users/check.mdw.ts',
    'import type { RootStore } from "$store";',
  ],
  [
    { middleware },
    'src/features/users/check.mdw.ts',
    'import type { RootStore } from "$store";',
  ],
  [
    { compositionRoots },
    'src/app/assembly/setup.ts',
    'import "$store/bootstrap";',
  ],
  [{ bootstrap }, 'src/app/assembly/setup.ts', 'import "$store/bootstrap";'],
  [
    {
      bootstrap,
      compositionRoots,
    },
    'src/app/assembly/setup.ts',
    'import "$store/fc/state";',
  ],
  [
    {},
    'src/features/users/domain/fc/reducer.test.ts',
    'import "$store/fc/state";',
  ],
  [
    {},
    'src/features/users/domain/fc/reducer.ts',
    'import type { RootStore } from "$store/fc/state";',
  ],
])(
  'missing roles or targets grant no access: %j in %s',
  async (extra, file, source) => {
    const options: Partial<StoreBoundaryOptions> = extra;
    const instance = withPolicies(
      createStoreBoundaryPolicies({
        store,
        ...options,
      }),
    );

    expect(await lint(file, source, instance)).toContain(
      'boundaries/dependencies',
    );
  },
);

test('supports a middleware-only application without dummy selectors', async () => {
  const instance = withPolicies(
    createStoreBoundaryPolicies({
      store,
      publicApi,
      middleware,
    }),
  );

  expect(
    await lint(
      'src/features/users/check.mdw.ts',
      'import type { RootStore } from "$store";',
      instance,
    ),
  ).toEqual([]);
});

test('supports composition roots with only a bootstrap entrypoint', async () => {
  const instance = withPolicies(
    createStoreBoundaryPolicies({
      store,
      bootstrap,
      compositionRoots,
    }),
  );

  expect(
    await lint(
      'src/app/assembly/setup.ts',
      'import "$store/bootstrap";',
      instance,
    ),
  ).toEqual([]);
});

test('role allowances supersede an earlier deliberate deny for that role', async () => {
  const components = { file: { path: 'src/features/**/*.view.ts' } };
  const instance = withPolicies([
    {
      from: components,
      disallow: { to: store },
    },
    ...createStoreBoundaryPolicies({
      store,
      publicApi,
      components,
    }),
  ]);

  expect(
    await lint('src/features/users/User.view.ts', 'import "$store";', instance),
  ).toEqual([]);
});

test('a later narrow deny preserves a stricter application restriction', async () => {
  const components = { file: { path: 'src/features/**/*.view.ts' } };
  const instance = withPolicies([
    ...createStoreBoundaryPolicies({
      store,
      publicApi,
      components,
    }),
    {
      from: components,
      disallow: { to: store },
    },
  ]);

  expect(
    await lint('src/features/users/User.view.ts', 'import "$store";', instance),
  ).toContain('boundaries/dependencies');
});
