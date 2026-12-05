import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ESLint } from 'eslint';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { format } from 'prettier';
import prettierConfig from '@gost-kit/prettier-config';
import globals from 'globals';
import { guard } from '@gost-kit/common';
import { createConfig, createTypeScriptPolicy } from './';

let root: string;

let eslint: ESLint;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'gost-tooling-'));

  await writeFile(
    join(root, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ES2024',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'preserve',
      },
      include: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
    }),
  );

  await writeFile(
    join(root, 'types.ts'),
    "export type User = { name: string };\nexport const token = 'hello';\n",
  );

  eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig({ tsconfigRootDir: root }),
  });
});

afterAll(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const lint = async (
  source: string,
  filename = 'case.ts',
  instance = eslint,
) => {
  const filePath = join(root, filename);

  await writeFile(filePath, source);

  const [result] = await instance.lintText(source, { filePath });

  expect(result).toBeDefined();

  expect(result.fatalErrorCount).toBe(0);

  return result;
};

test('opts into common helper diagnostics in plain TypeScript', async () => {
  const code =
    'export const isText = (value: string | null): boolean => {\n' +
    "  return typeof value === 'string';\n" +
    '};';

  const enabled = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig({
      tsconfigRootDir: root,
      common: true,
    }),
  });

  const commonRules = (result: ESLint.LintResult) => {
    return result.messages
      .map(({ ruleId }) => {
        return ruleId;
      })
      .filter((ruleId) => {
        return ruleId?.startsWith('gost/prefer-');
      });
  };

  expect(commonRules(await lint(code, 'common.ts'))).toEqual([]);

  expect(commonRules(await lint(code, 'common.ts', enabled))).toEqual([
    'gost/prefer-nullish-types',
    'gost/prefer-guard',
  ]);
});

test('keeps nullish comparisons without strictNullChecks', async () => {
  const nonStrict = join(root, 'non-strict');

  await mkdir(nonStrict);

  await writeFile(
    join(nonStrict, 'tsconfig.json'),
    JSON.stringify({
      extends: '../tsconfig.json',
      compilerOptions: { strictNullChecks: false },
    }),
  );

  const enabled = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig({
      tsconfigRootDir: root,
      common: true,
    }),
  });

  const result = await lint(
    'export const read = (value: string | null): boolean => { return value === null; };',
    'non-strict/case.ts',
    enabled,
  );

  expect(
    result.messages.map(({ ruleId }) => {
      return ruleId;
    }),
  ).not.toContain('gost/prefer-guard');
});

const cases = [
  ['E01', 'no-debugger', 'debugger;', 'js'],
  [
    'E02',
    'curly',
    'export const f = (value: boolean) => { if (value) return 1; };',
    'ts',
  ],
  [
    'E03',
    'eqeqeq',
    'export const f = (value: number) => { return value == 1; };',
    'ts',
  ],
  ['E04-var', 'no-var', 'export var value = 1;', 'ts'],
  [
    'E04-const',
    'prefer-const',
    'export const f = () => { let value = 1;\n\nreturn value; };',
    'ts',
  ],
  [
    'E05',
    '@typescript-eslint/no-unused-vars',
    'export const f = (unused: number, value: number) => { return value; };',
    'ts',
  ],
  [
    'E06',
    'no-else-return',
    'export const f = (value: boolean) => { if (value) { return 1; } else { return 0; } };',
    'ts',
  ],
  [
    'E07',
    'object-shorthand',
    'const value = 1;\n\nexport const result = { value: value };',
    'ts',
  ],
  [
    'E08-types',
    '@typescript-eslint/consistent-type-imports',
    "import { User } from './types';\n\nexport const f = (value: User) => { return value.name; };",
    'ts',
  ],
  [
    'E08-side-effects',
    '@typescript-eslint/no-import-type-side-effects',
    "import { type User } from './types';\n\nexport const f = (value: User) => { return value.name; };",
    'ts',
  ],
  [
    'E09',
    'import-x/no-duplicates',
    "import { token } from './types';\nimport type { User } from './types';\n\nexport const f = (value: User) => { return token + value.name; };",
    'ts',
  ],
  [
    'E10',
    '@stylistic/padding-line-between-statements',
    'export const f = (value: boolean) => {\nvoid value;\nif (value) { return 1; }\n\nreturn 0;\n};',
    'ts',
  ],
  [
    'E11',
    '@stylistic/padding-line-between-statements',
    'export const f = () => {\nvoid 0;\nreturn 1;\n};',
    'ts',
  ],
  [
    'E12',
    '@stylistic/padding-line-between-statements',
    'export const f = () => {\nconst value = 1;\nvoid value;\n};',
    'ts',
  ],
  [
    'T01',
    '@typescript-eslint/no-explicit-any',
    'export const value: any = 1;',
    'ts',
  ],
  [
    'T02',
    '@typescript-eslint/no-floating-promises',
    'Promise.resolve(1);',
    'ts',
  ],
  [
    'T03',
    '@typescript-eslint/no-misused-promises',
    '[1].forEach(async () => { await Promise.resolve(); });',
    'ts',
  ],
  [
    'T04',
    '@typescript-eslint/await-thenable',
    'export const f = async () => { await 1; };',
    'ts',
  ],
  [
    'T05',
    '@typescript-eslint/switch-exhaustiveness-check',
    "export const f = (value: 'a' | 'b') => { switch (value) { case 'a': return 1; } };",
    'ts',
  ],
  [
    'T06',
    '@typescript-eslint/no-unnecessary-type-assertion',
    'export const f = (value: string) => { return value as string; };',
    'ts',
  ],
  [
    'T07',
    '@typescript-eslint/no-non-null-assertion',
    'declare const value: string | undefined;\n\nexport const text = value!;',
    'ts',
  ],
  ['A01', 'arrow-body-style', 'export const value = () => 1;', 'ts'],
  ['A02', 'import-x/no-default-export', 'export default 1;', 'ts'],
  [
    'A03',
    'no-param-reassign',
    "export const change = (value: { name: string }) => { value.name = 'Ada'; };",
    'ts',
  ],
  [
    'A04',
    'no-await-in-loop',
    'export const run = async () => { for (let i = 0; i < 2; i += 1) { await Promise.resolve(); } };',
    'ts',
  ],
  ['A05', 'no-plusplus', 'export let count = 0;\n\ncount++;', 'ts'],
  [
    'A06',
    'no-restricted-syntax',
    'for (const item of [1]) { void item; }',
    'ts',
  ],
] as const;

describe.each(cases)('%s', (_policy, ruleId, source, extension) => {
  test('reports the expected rule as an error, without parser failures', async () => {
    const result = await lint(source, `case.${extension}`);

    expect(result.messages).toContainEqual(
      expect.objectContaining({
        ruleId,
        severity: 2,
      }),
    );
  });
});

test('valid TS, declarations, grouped constants and underscore arguments pass', async () => {
  const result = await lint(
    "export type User = { name: string };\n\nexport const name = (_unused: number, user: User) => {\n  const value = user.name;\n  const empty = '';\n\n  if (value === empty) {\n    return 'Anonymous';\n  }\n\n  return value;\n};\n",
  );

  expect(result.messages).toEqual([]);
});

test('ordinary JS does not require a tsconfig or TypeScript parser service', async () => {
  const project = join(root, 'javascript-only');

  await mkdir(project);

  const instance = new ESLint({
    cwd: project,
    overrideConfigFile: true,
    overrideConfig: createConfig({ tsconfigRootDir: project }),
  });

  const [result] = await instance.lintText(
    'export const read = (value) => { return value; };',
    { filePath: join(project, 'code.js') },
  );

  expect(result.messages).toEqual([]);
});

test.each([
  'eslint',
  'prettier',
  'vite',
  'vitest',
  'playwright',
  'rollup',
  'webpack',
])('permits default exports in %s configuration files only', async (tool) => {
  const result = await lint('export default {};', `${tool}.config.js`);

  expect(result.messages).toEqual([]);
});

test('test files retain all selected errors, including non-null assertions', async () => {
  const result = await lint(
    'declare const value: string | undefined;\n\nexport const text = value!;',
    'example.test.ts',
  );

  expect(result.messages).toContainEqual(
    expect.objectContaining({
      ruleId: '@typescript-eslint/no-non-null-assertion',
      severity: 2,
    }),
  );
});

test('environments and rule overrides belong to the consumer', async () => {
  const source = 'export const platform = process.platform;';

  const missing = await lint(source, 'script.js');

  const custom = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      ...createConfig({ tsconfigRootDir: root }),
      {
        files: ['**/*.js'],
        languageOptions: { globals: globals.node },
        rules: { eqeqeq: 'off' },
      },
    ],
  });

  const configured = await lint(source, 'script.js', custom);

  const overridden = await lint(
    'export const equal = (value) => { return value == 1; };',
    'compare.js',
    custom,
  );

  expect(missing.messages).toContainEqual(
    expect.objectContaining({ ruleId: 'no-undef' }),
  );

  expect(configured.messages).toEqual([]);

  expect(overridden.messages).toEqual([]);
});

test('type-aware TS without a consumer tsconfig fails explicitly', async () => {
  const project = join(root, 'missing-config');

  await mkdir(project);

  await writeFile(join(project, 'code.ts'), 'export const value = 1;');

  const instance = new ESLint({
    cwd: project,
    overrideConfigFile: true,
    overrideConfig: createConfig({ tsconfigRootDir: project }),
  });

  const [result] = await instance.lintText('export const value = 1;', {
    filePath: join(project, 'code.ts'),
  });

  expect(result.fatalErrorCount).toBe(1);

  expect(result.messages[0].message).toMatch(/project service|tsconfig/i);
});

test('factory requires an explicit absolute consumer root', () => {
  expect(() => {
    return createConfig({ tsconfigRootDir: '.' });
  }).toThrow(/absolute/i);
});

test('autofixes and Prettier converge, including merged value/type imports', async () => {
  const source =
    "import { token } from './types';\nimport type { User } from './types';\nexport const name = (user: User) => token + user.name;";

  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    fix: true,
    overrideConfig: createConfig({ tsconfigRootDir: root }),
  });

  const first = await lint(source, 'fix.ts', instance);

  const formatted = await format(first.output ?? source, {
    ...prettierConfig,
    parser: 'typescript',
  });

  const second = await lint(formatted, 'fix.ts', instance);

  expect(second.messages).toEqual([]);

  expect(second.output ?? formatted).toBe(formatted);

  expect(
    await format(formatted, {
      ...prettierConfig,
      parser: 'typescript',
    }),
  ).toBe(formatted);

  expect(formatted).toMatch(/import \{ token, type User \}/);
});

test('fixes nested object literals and converges with Prettier', async () => {
  const source = [
    'export type Pair = { first: number; second: number };',
    'const { first, second } = { first: 1, second: 2 };',
    'export const result = { state: { first, second } };',
    'export const compact = { value: 1 };',
  ].join('\n');

  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    fix: true,
    overrideConfig: createConfig({ tsconfigRootDir: root }),
  });

  const first = await lint(source, 'object-layout.ts', instance);

  const formatting = {
    ...prettierConfig,
    parser: 'typescript',
  };

  const output = await format(first.output ?? source, formatting);

  const repeated = await lint(output, 'object-layout.ts', instance);

  expect(repeated.messages).toEqual([]);

  expect(repeated.output).toBeUndefined();

  expect(await format(output, formatting)).toBe(output);

  expect(output).toContain(
    'export type Pair = { first: number; second: number };',
  );

  expect(output).toContain('const { first, second } =');

  expect(output).toContain('export const compact = { value: 1 };');

  expect(output).toContain('state: {\n    first,\n    second,\n  }');
});

test('preserves the target of an inline next-line directive when fixing an object', async () => {
  const source = [
    'export const settings = { /* eslint-disable-next-line no-undef */ enabled: true,',
    '  value: injectedValue,',
    '};',
  ].join('\n');

  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    fix: true,
    overrideConfig: createConfig({ tsconfigRootDir: root }),
  });

  const fixed = await lint(source, 'object-directive.js', instance);

  expect(fixed.messages).toEqual([]);

  expect(fixed.output).toContain(
    '{\n/* eslint-disable-next-line no-undef */ enabled: true,',
  );
});

test('all active rules are errors in JS, TS and test configurations', async () => {
  const paths = ['severity.js', 'severity.ts', 'severity.test.ts'];

  const configs = await Promise.all(
    paths.map(async (file) => {
      return eslint.calculateConfigForFile(join(root, file));
    }),
  );

  configs.forEach((config) => {
    const entries = Object.values(config.rules ?? {});

    expect(entries.length).toBeGreaterThan(0);

    expect(
      entries.every((entry) => {
        return guard.array(entry) && (entry[0] === 0 || entry[0] === 2);
      }),
    ).toBe(true);
  });
});

test('manual declarations are checked; generated files require a consumer override', async () => {
  const result = await lint('export type Unsafe = any;', 'manual.d.ts');

  expect(result.messages).toContainEqual(
    expect.objectContaining({
      ruleId: '@typescript-eslint/no-explicit-any',
      severity: 2,
    }),
  );
});

test('build outputs are ignored and arbitrary config directories get no export exception', async () => {
  await mkdir(join(root, 'dist'));

  const ignored = await eslint.lintText('export default 1;', {
    filePath: join(root, 'dist/output.js'),
    warnIgnored: false,
  });

  await mkdir(join(root, 'config'));

  const source = 'export default 1;';

  await writeFile(join(root, 'config/source.ts'), source);

  const [ordinary] = await eslint.lintText(source, {
    filePath: join(root, 'config/source.ts'),
  });

  expect(ignored).toEqual([]);

  expect(ordinary.fatalErrorCount).toBe(0);

  expect(ordinary.messages).toContainEqual(
    expect.objectContaining({
      ruleId: 'import-x/no-default-export',
      severity: 2,
    }),
  );
});

test('exported declarations require separation from following steps', async () => {
  const result = await lint('export const value = 1;\nvoid value;');

  expect(result.messages).toContainEqual(
    expect.objectContaining({
      ruleId: '@stylistic/padding-line-between-statements',
      severity: 2,
    }),
  );
});

test('variables and exports may share a declaration group', async () => {
  const result = await lint(
    'const value = 1;\nexport const result = value;\nexport type Result = number;\nexport function read() { return result; }\n\nvoid read;\n',
  );

  expect(result.messages).toEqual([]);
});

test.each(['jsx', 'tsx'])(
  '%s receives syntax and general policy checks',
  async (extension) => {
    const argument = extension === 'tsx' ? 'value: number' : 'value';

    const source = `export const render = (${argument}) => { if (value == 1) return <div />; return <span />; };`;

    const result = await lint(source, `View.${extension}`);

    expect(result.messages).toContainEqual(
      expect.objectContaining({
        ruleId: 'eqeqeq',
        severity: 2,
      }),
    );

    expect(result.messages).toContainEqual(
      expect.objectContaining({
        ruleId: 'curly',
        severity: 2,
      }),
    );
  },
);

test('public adapter policy includes recommended, shared and type-aware rules', async () => {
  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      {
        ...createTypeScriptPolicy({ tsconfigRootDir: root }),
        files: ['**/*.ts'],
      },
    ],
  });

  const result = await lint(
    'export type Empty = {};\nPromise.resolve();',
    'Adapter.ts',
    instance,
  );

  expect(result.messages).toContainEqual(
    expect.objectContaining({
      ruleId: '@typescript-eslint/no-empty-object-type',
      severity: 2,
    }),
  );

  expect(result.messages).toContainEqual(
    expect.objectContaining({
      ruleId: '@typescript-eslint/no-floating-promises',
      severity: 2,
    }),
  );
});

test.each(['jsx', 'tsx'])(
  '%s supports JSX component references without framework plugins',
  async (extension) => {
    const result = await lint(
      'const Button = () => { return <div />; };\n\nexport const view = <Button />;',
      `Components.${extension}`,
    );

    expect(result.messages).toEqual([]);
  },
);

describe.each(['js', 'ts'])(
  'statement padding through the public %s config',
  (extension) => {
    const cases = [
      [
        'const',
        'void 0;\nconst value = 1;\nvoid value;',
        'void 0;\n\nconst value = 1;\n\nvoid value;',
      ],
      [
        'let',
        'void 0;\nlet value = 1;\nvalue = 2;\nvoid value;',
        'void 0;\n\nlet value = 1;\n\nvalue = 2;\n\nvoid value;',
      ],
      [
        'var',
        'void 0;\nvar value = 1;\nvalue = 2;\nvoid value;',
        'void 0;\n\nvar value = 1;\n\nvalue = 2;\n\nvoid value;',
      ],
      [
        'function',
        'void 0;\nfunction read() { return 1; }\nvoid read;',
        'void 0;\n\nfunction read() { return 1; }\n\nvoid read;',
      ],
      [
        'adjacent declarations',
        'const one = 1;\nconst two = 2;\nvoid [one, two];',
        'const one = 1;\nconst two = 2;\n\nvoid [one, two];',
      ],
      [
        'object const',
        'void 0;\nconst value = {\n  count: 1,\n  ready: true,\n};\nvoid value;',
        'void 0;\n\nconst value = {\n  count: 1,\n  ready: true,\n};\n\nvoid value;',
      ],
      [
        'arrow const',
        'void 0;\nconst read = () => { return 1; };\nvoid read;',
        'void 0;\n\nconst read = () => { return 1; };\n\nvoid read;',
      ],
      [
        'await and call statements',
        'await Promise.resolve();\nawait Promise.resolve();\nObject.keys({});',
        'await Promise.resolve();\n\nawait Promise.resolve();\n\nObject.keys({});',
      ],
    ];

    test.each(cases)(
      'diagnoses and fixes %s without consumer rules/plugins',
      async (_name, source, expected) => {
        const rule = '@stylistic/padding-line-between-statements';

        const filename = `padding-${extension}.${extension}`;

        const code = `export const run = async () => {\n${source}\n};\n`;

        const fixedCode = `export const run = async () => {\n${expected}\n};\n`;

        const result = await lint(code, filename);

        expect(result.messages).toContainEqual(
          expect.objectContaining({
            ruleId: rule,
            severity: 2,
          }),
        );

        const fixer = new ESLint({
          cwd: root,
          overrideConfigFile: true,
          overrideConfig: createConfig({ tsconfigRootDir: root }),
          // Isolate padding edits from unrelated no-var and prefer-const autofixes.
          fix: ({ ruleId }) => {
            return ruleId === rule;
          },
        });

        const first = await lint(code, filename, fixer);

        expect(first.output).toBe(fixedCode);

        const stable = await lint(fixedCode, filename, fixer);

        expect(stable.output).toBeUndefined();

        expect(
          stable.messages.filter(({ ruleId }) => {
            return ruleId === rule;
          }),
        ).toEqual([]);

        const formatted = await format(fixedCode, {
          ...prettierConfig,
          parser: extension === 'ts' ? 'typescript' : 'babel',
        });

        const afterPrettier = await lint(formatted, filename, fixer);

        expect(afterPrettier.output).toBeUndefined();

        expect(
          afterPrettier.messages.filter(({ ruleId }) => {
            return ruleId === rule;
          }),
        ).toEqual([]);
      },
    );
  },
);

test('exported function declarations retain export grouping', async () => {
  const source =
    'export function first() { return 1; }\nexport function second() { return 2; }\n';
  const result = await lint(source, 'exported-functions.ts');

  expect(result.messages).toEqual([]);
});
