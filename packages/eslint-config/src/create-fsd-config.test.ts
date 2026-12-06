import { ESLint } from 'eslint';
import { mkdtemp, mkdir, writeFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createConfig } from './create-config';

let root: string;
let eslint: ESLint;

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'gost-fsd-')));

  const files = [
    'src/app/index.ts',
    'src/app/bootstrap.ts',
    'src/features/users/index.ts',
    'src/features/users/private.ts',
    'src/features/other/index.ts',
    'src/entities/user/index.ts',
    'src/entities/user/private.ts',
    'src/shared/lib/index.ts',
    'src/shared/lib/private.ts',
    'src/shared/ui/button/index.ts',
    'src/shared/ui/button/private.ts',
    'src/store/index.ts',
    'src/store/bootstrap.ts',
    'src/store/private.ts',
    'src/store/fc/state.ts',
    'src/store/fc/action.ts',
    'src/store/fc/effect.ts',
    'src/store/demo/index.ts',
    'src/store/demo/bootstrap.ts',
    'src/store/demo/fc/state.ts',
    'e2e/demo/index.ts',
    'e2e/demo/routes.ts',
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
        strict: true,
        baseUrl: '.',
        paths: {
          $store: ['src/store/index.ts'],
          '$store/*': ['src/store/*'],
          '$shared/*': ['src/shared/*'],
          '$features/*': ['src/features/*'],
        },
      },
      include: ['**/*.ts'],
    }),
  );

  eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig({
      tsconfigRootDir: root,
      profiles: ['fsd'],
      project: { generated: ['src/shared/ui/generated/**'] },
      fsd: {
        modules: [
          {
            path: 'e2e/demo',
            role: 'stand',
          },
        ],
        stores: [
          {
            path: 'src/store',
            publicConsumers: ['src/features/users/**'],
            components: ['src/features/users/View.ts'],
            middleware: ['src/features/users/*.mdw.ts'],
            reducers: ['src/features/users/domain/fc/reducer.ts'],
            reducerTests: ['src/features/users/domain/fc/reducer.test.ts'],
            compositionRoots: ['src/app/bootstrap.ts'],
          },
          {
            path: 'src/store/demo',
            sharedFactory: {
              file: 'private.ts',
              consumers: [],
            },
            compositionRoots: ['e2e/demo/bootstrap.ts'],
          },
        ],
      },
    }),
  });
});

afterAll(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const check = async (file: string, source: string) => {
  await mkdir(dirname(join(root, file)), { recursive: true });

  await writeFile(join(root, file), source);

  const [result] = await eslint.lintFiles([join(root, file)]);

  expect(result.fatalErrorCount, JSON.stringify(result.messages)).toBe(0);

  return result.messages.filter(({ ruleId }) => {
    return (
      ruleId?.startsWith('boundaries/') || ruleId === 'no-restricted-imports'
    );
  });
};

test.each([
  ['src/app/Screen.ts', "import '../../src/features/users';"],
  ['src/features/users/local.ts', "import './private';"],
  ['src/features/users/read.ts', "import '$shared/lib';"],
  ['src/shared/ui/generated/View.ts', "import '$shared/lib/private';"],
  ['src/features/users/read.ts', "import '$shared/ui/button';"],
  ['src/features/users/View.ts', "import { useStore } from '$store';"],
  [
    'src/features/users/guard.mdw.ts',
    "import type { RootStore } from '$store';",
  ],
  [
    'src/features/users/domain/fc/reducer.test.ts',
    "import { rootState } from '$store/fc/state';",
  ],
  ['src/app/bootstrap.ts', "import '$store/bootstrap';"],
  ['e2e/demo/bootstrap.ts', "import '../../src/store/demo/bootstrap';"],
])('permits declared role %s: %s', async (file, source) => {
  expect(await check(file, source)).toEqual([]);
});

test.each([
  ['src/features/users/read.ts', "import '../other';"],
  ['src/features/users/read.ts', "import '../../entities/user/private';"],
  ['src/features/users/read.ts', "import '$shared/lib/private';"],
  ['src/shared/lib/read.ts', "import '$shared/lib/private';"],
  ['src/features/users/read.ts', "import '$shared/ui/button/private';"],
  ['src/features/users/read.ts', "import '$store/bootstrap';"],
  ['src/features/users/guard.mdw.ts', "import { useStore } from '$store';"],
  [
    'src/features/users/domain/fc/reducer.ts',
    "import { useStore } from '$store';",
  ],
  [
    'src/features/users/domain/fc/reducer.ts',
    "import { rootState } from '$store/fc/state';",
  ],
  ['src/shared/ui/button/View.ts', "import '$store';"],
  ['src/shared/ui/generated/View.ts', "import '$store';"],
  ['src/shared/lib/read.ts', "import '$store';"],
  ['src/store/fc/effect.ts', "import '../../../e2e/demo';"],
  ['src/store/private.ts', "import './demo';"],
  ['src/features/users/read.ts', "import '../../store/demo';"],
])('rejects forbidden dependency %s: %s', async (file, source) => {
  expect((await check(file, source)).length).toBeGreaterThan(0);
});

test('requires complete classification', async () => {
  expect(
    (await check('src/misc/read.ts', 'export const value = 1;')).map(
      ({ ruleId }) => {
        return ruleId;
      },
    ),
  ).toContain('boundaries/no-unknown-files');
});
