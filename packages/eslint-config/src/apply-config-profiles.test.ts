import { ESLint } from 'eslint';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyConfigProfiles, createConfig } from './';

let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'gost-adapter-'));
});

afterAll(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

test('framework adapters keep syntax recommendations for generated files and authored policy for source', async () => {
  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: applyConfigProfiles(
      {
        tsconfigRootDir: root,
        profiles: ['frontend'],
        project: { generated: ['src/generated/**'] },
      },
      createConfig({ tsconfigRootDir: root }),
      [
        {
          files: ['src/**/*.ts'],
          rules: { 'no-debugger': 'error' },
        },
      ],
    ),
  });
  const generated = await instance.calculateConfigForFile(
    join(root, 'src/generated/client.ts'),
  );
  const authored = await instance.calculateConfigForFile(
    join(root, 'src/read.ts'),
  );

  expect(generated.rules['no-debugger'][0]).toBe(2);

  expect(generated.rules.complexity).toBeUndefined();

  expect(generated.rules['@typescript-eslint/no-unsafe-return'][0]).toBe(0);

  expect(authored.rules.complexity).toEqual([1, 10]);
});

test('does not apply adapter recommendations when no profiles are selected', () => {
  const layers = createConfig({ tsconfigRootDir: root });

  expect(
    applyConfigProfiles({ tsconfigRootDir: root }, layers, [
      { rules: { 'no-debugger': 'off' } },
    ]),
  ).toEqual(layers);
});
