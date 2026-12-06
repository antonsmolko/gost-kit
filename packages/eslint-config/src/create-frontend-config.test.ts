import { ESLint } from 'eslint';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createConfig } from './create-config';

let root: string;
let eslint: ESLint;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'gost-frontend-'));

  await mkdir(join(root, 'src'), { recursive: true });

  await mkdir(join(root, 'scripts'), { recursive: true });

  await writeFile(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ES2024',
        module: 'ESNext',
        moduleResolution: 'Bundler',
      },
      include: ['src/**/*.ts'],
    }),
  );

  eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig({
      tsconfigRootDir: root,
      profiles: ['frontend'],
      project: {
        generated: ['src/generated/**'],
        iteration: ['src/sequence.ts'],
        sequentialAsync: ['src/sequence.ts'],
        mutableCounters: { 'scripts/audit.mjs': ['counts'] },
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

const config = async (file: string) => {
  return eslint.calculateConfigForFile(join(root, file));
};
const lint = async (file: string, text: string) => {
  await mkdir(join(root, file, '..'), { recursive: true });

  await writeFile(join(root, file), text);

  const [result] = await eslint.lintText(text, { filePath: join(root, file) });

  expect(result.fatalErrorCount).toBe(0);

  return result.messages.map((message) => {
    return message.ruleId;
  });
};

describe('frontend profile', () => {
  it('owns the exact maintainability thresholds and typed correctness', async () => {
    const effective = await config('src/read.ts');

    expect(effective.rules.complexity).toEqual([1, 10]);

    expect(effective.rules['max-depth']).toEqual([1, 4]);

    expect(effective.rules['max-lines-per-function']).toEqual([
      1,
      {
        max: 80,
        skipBlankLines: true,
        skipComments: true,
      },
    ]);

    expect(effective.rules['@typescript-eslint/no-unsafe-return'][0]).toBe(2);

    expect(
      effective.rules['@typescript-eslint/no-unnecessary-condition'][0],
    ).toBe(2);
  });

  it('rejects Node and test globals in browser source but allows them in their roles', async () => {
    expect(
      await lint(
        'src/browser.ts',
        'export const read = () => [process, expect, window];',
      ),
    ).toContain('no-restricted-globals');

    expect(
      await lint(
        'src/browser.test.ts',
        'export const read = () => expect(true);',
      ),
    ).not.toContain('no-restricted-globals');

    expect(
      await lint('scripts/read.cjs', 'module.exports = () => process.pid;'),
    ).not.toContain('no-undef');
  });

  it('keeps generated syntax checks while excluding typed and authored rules', async () => {
    const effective = await config('src/generated/api.ts');

    expect(effective.rules.complexity?.[0] ?? 0).toBe(0);

    expect(effective.rules['@typescript-eslint/no-unsafe-return'][0]).toBe(0);

    expect(effective.rules['@typescript-eslint/no-unused-vars'][0]).toBe(2);

    expect(effective.languageOptions.parserOptions.projectService).toBe(false);
  });

  it('limits iteration, sequential await and counter mutation to explicit roles', async () => {
    const allowed = await config('src/sequence.ts');
    const ordinary = await config('src/read.ts');
    const audit = await config('scripts/audit.mjs');

    expect(allowed.rules['no-await-in-loop'][0]).toBe(0);

    expect(ordinary.rules['no-await-in-loop'][0]).toBe(2);

    expect(audit.rules['no-param-reassign']).toEqual([
      2,
      {
        props: true,
        ignorePropertyModificationsFor: ['counts'],
      },
    ]);
  });

  it('keeps the existing factory opt-in behavior', async () => {
    const base = new ESLint({
      cwd: root,
      overrideConfigFile: true,
      overrideConfig: createConfig({ tsconfigRootDir: root }),
    });
    const effective = await base.calculateConfigForFile(
      join(root, 'src/read.ts'),
    );

    expect(effective.rules.complexity).toBeUndefined();
  });
});

it('roots project scopes and the guard off-layer at tsconfigRootDir in a monorepo', async () => {
  const projectRoot = join(root, 'packages/app');

  await mkdir(join(projectRoot, 'src/shared/lib'), { recursive: true });

  await writeFile(
    join(projectRoot, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { strict: true },
      include: ['src/**/*.ts'],
    }),
  );

  const implementation = join(projectRoot, 'src/shared/lib/guard.ts');
  const code =
    "export const guard = { string: (value: unknown) => { return typeof value === 'string'; } };";

  await writeFile(implementation, code);

  const ordinary = join(projectRoot, 'src/read.ts');

  await writeFile(
    ordinary,
    "export const read = (value: unknown) => { return typeof value === 'string'; };",
  );

  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig({
      tsconfigRootDir: projectRoot,
      common: true,
      profiles: ['frontend'],
      project: {
        source: ['**/*.ts'],
        guard: {
          source: '$shared/lib',
          implementation: 'src/shared/lib/guard.ts',
        },
      },
    }),
  });
  const [result] = await instance.lintFiles([implementation]);

  expect(result.fatalErrorCount, JSON.stringify(result.messages)).toBe(0);

  expect(
    result.messages.filter(({ ruleId }) => {
      return ruleId === 'gost/prefer-guard';
    }),
  ).toEqual([]);

  const implementationConfig =
    await instance.calculateConfigForFile(implementation);

  expect(implementationConfig.rules['gost/prefer-guard'][0]).toBe(0);

  const ordinaryConfig = await instance.calculateConfigForFile(ordinary);

  expect(ordinaryConfig.rules['gost/prefer-guard'][0]).toBe(2);

  const [ordinaryResult] = await instance.lintFiles([ordinary]);

  expect(
    ordinaryResult.fatalErrorCount,
    JSON.stringify(ordinaryResult.messages),
  ).toBe(0);

  expect(
    ordinaryResult.messages.filter(({ ruleId }) => {
      return ruleId === 'gost/prefer-guard';
    }),
  ).toHaveLength(1);

  const outside = await instance.calculateConfigForFile(
    join(root, 'src/ordinary.ts'),
  );

  expect(outside?.rules?.['gost/prefer-guard']).toBeUndefined();
});
