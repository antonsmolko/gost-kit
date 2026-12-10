import { afterAll, beforeAll, expect, test } from 'vitest';
import { ESLint, Linter, type Rule } from 'eslint';
import original from '@stylistic/eslint-plugin';
import { withLineEndings } from './statement-padding';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createConfig } from './';

const ruleId = '@stylistic/padding-line-between-statements';
let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'gost93-padding-'));

  await mkdir(join(root, 'src'));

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
});

afterAll(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

const lint = async (source: string, filename: string, never = false) => {
  const filePath = join(root, 'src', filename);

  await writeFile(filePath, source);

  const config = createConfig({ tsconfigRootDir: root });
  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: never
      ? [
          ...config,
          {
            rules: {
              [ruleId]: [
                'error',
                {
                  blankLine: 'never',
                  prev: '*',
                  next: '*',
                },
              ],
            },
          },
        ]
      : config,
    ruleFilter: ({ ruleId: id }) => {
      return id === ruleId;
    },
    fix: true,
  });
  const [result] = await instance.lintFiles([filePath]);

  expect(result.fatalErrorCount, JSON.stringify(result.messages)).toBe(0);

  // ESLint's dry-run API returns edits without writing them back to disk.
  expect(await readFile(filePath, 'utf8')).toBe(source);

  return result;
};

const sourceLines = [
  'const first = 1;',
  'const second = 2;',
  '// Keep the following call attached to this comment.',
  'console.info(first);',
  'console.info(second);',
  'async function run() {',
  'const value = `first',
  'second`;',
  'console.info(value);',
  '// eslint-disable-next-line @stylistic/padding-line-between-statements',
  'console.info(first);',
  'await Promise.resolve();',
  'await Promise.resolve();',
  '}',
  'function done() {}',
  'void run();',
  'done();',
  '',
];
const expectedLines = [
  'const first = 1;',
  'const second = 2;',
  '',
  '// Keep the following call attached to this comment.',
  'console.info(first);',
  '',
  'console.info(second);',
  '',
  'async function run() {',
  'const value = `first',
  'second`;',
  '',
  'console.info(value);',
  '// eslint-disable-next-line @stylistic/padding-line-between-statements',
  'console.info(first);',
  '',
  'await Promise.resolve();',
  '',
  'await Promise.resolve();',
  '}',
  '',
  'function done() {}',
  '',
  'void run();',
  '',
  'done();',
  '',
];

test.each([
  ['input.ts', '\n'],
  ['input.ts', '\r\n'],
  ['input.mjs', '\n'],
  ['input.mjs', '\r\n'],
])(
  'preserves endings in insertion fixes for %s / %j',
  async (filename, newline) => {
    const source = sourceLines.join(newline);
    const expected = expectedLines.join(newline);
    const result = await lint(source, filename);

    expect(result.output).toBe(expected);

    expect(result.messages).toEqual([]);

    expect((await lint(expected, filename)).output).toBeUndefined();
  },
);

test.each([
  ['remove.ts', '\n'],
  ['remove.ts', '\r\n'],
  ['remove.mjs', '\n'],
  ['remove.mjs', '\r\n'],
])(
  'preserves endings when removing padding in %s / %j',
  async (filename, newline) => {
    const source = [
      'const first = 1;',
      '',
      'console.info(first);',
      'const run = () => {',
      'console.info(1);',
      '',
      'console.info(2);',
      '};',
      'run();',
      '',
    ].join(newline);
    const expected = [
      'const first = 1;',
      'console.info(first);',
      'const run = () => {',
      'console.info(1);',
      'console.info(2);',
      '};',
      'run();',
      '',
    ].join(newline);
    const result = await lint(source, filename, true);

    expect(result.output).toBe(expected);

    expect(result.messages).toEqual([]);

    expect((await lint(expected, filename, true)).output).toBeUndefined();
  },
);

test('uses CRLF edits for mixed source without rewriting existing LF or template bytes', async () => {
  const source =
    'const value = `first\nsecond`;\nconsole.info(value);\r\nconsole.info(2);\n';
  const expected =
    'const value = `first\nsecond`;\r\n\nconsole.info(value);\r\n\r\nconsole.info(2);\n';
  const result = await lint(source, 'mixed.mjs');

  expect(result.output).toBe(expected);

  expect((await lint(expected, 'mixed.mjs')).output).toBeUndefined();
});

test('keeps the rule module metadata, options and one plugin identity', () => {
  const layers = createConfig({ tsconfigRootDir: root });
  const registrations = layers.flatMap((layer) => {
    return layer.plugins?.['@stylistic'] ?? [];
  });

  expect(registrations.length).toBeGreaterThan(0);

  const plugin = registrations[0];
  const wrapped = plugin.rules?.['padding-line-between-statements'];
  const upstream = original.rules['padding-line-between-statements'];

  expect(new Set(registrations).size).toBe(1);

  expect(Object.keys(plugin.rules ?? {})).toEqual(Object.keys(original.rules));

  expect(wrapped?.meta).toBe(upstream.meta);

  expect(plugin.rules?.['indent']).toBe(original.rules.indent);
});

test('normalizing an already wrapped fix is safe and options still apply', () => {
  const layers = createConfig({ tsconfigRootDir: root });
  const plugin = layers.find((layer) => {
    return layer.plugins?.['@stylistic'];
  })?.plugins?.['@stylistic'];
  const wrapped = plugin?.rules?.['padding-line-between-statements'];
  const options = layers.find((layer) => {
    return layer.rules?.[ruleId];
  })?.rules?.[ruleId];

  if (
    !plugin ||
    !wrapped ||
    !('create' in wrapped) ||
    !Array.isArray(options)
  ) {
    throw new Error('Public config must supply statement padding');
  }

  const twice = {
    ...plugin,
    rules: {
      ...plugin.rules,
      'padding-line-between-statements': {
        ...wrapped,
        create: (context: Rule.RuleContext) => {
          return wrapped.create(withLineEndings(context));
        },
      },
    },
  };
  const linter = new Linter();
  const source =
    'const first = 1;\r\nconsole.info(first);\r\nconsole.info(2);\r\n';
  const expected =
    'const first = 1;\r\n\r\nconsole.info(first);\r\n\r\nconsole.info(2);\r\n';
  const config = {
    plugins: { '@stylistic': twice },
    rules: { [ruleId]: options },
  };

  expect(linter.verifyAndFix(source, config).output).toBe(expected);

  expect(linter.verifyAndFix(expected, config).fixed).toBe(false);

  const warned = linter.verify(source, {
    ...config,
    rules: { [ruleId]: ['warn', ...options.slice(1)] },
  });

  expect(warned).toHaveLength(2);

  expect(
    warned.every(({ severity }) => {
      return severity === 1;
    }),
  ).toBe(true);

  expect(
    linter.verifyAndFix(source, {
      ...config,
      rules: { [ruleId]: 'off' },
    }).fixed,
  ).toBe(false);
});

test('composes upstream preset rules without registering its plugin again', async () => {
  const filePath = join(root, 'src', 'preset.mjs');
  const source =
    'const first = 1;\r\nconsole.info(first);\r\nconsole.info(2);\r\n';

  await writeFile(filePath, source);

  const instance = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [
      ...createConfig({ tsconfigRootDir: root }),
      { rules: original.configs.recommended.rules },
    ],
    ruleFilter: ({ ruleId: id }) => {
      return id === ruleId;
    },
    fix: true,
  });
  const [result] = await instance.lintFiles([filePath]);

  expect(result.output).toBe(
    'const first = 1;\r\n\r\nconsole.info(first);\r\n\r\nconsole.info(2);\r\n',
  );

  expect(result.messages).toEqual([]);
});

test('owned Stylistic registration does not expose presets bound to the original plugin', () => {
  const layers = createConfig({ tsconfigRootDir: root });
  const plugin = layers.find((layer) => {
    return layer.plugins?.['@stylistic'];
  })?.plugins?.['@stylistic'];

  expect(plugin).toBeDefined();

  expect(Object.keys(plugin?.configs ?? {})).toEqual([]);

  expect(original.configs.recommended.plugins?.['@stylistic']).toBe(original);
});

test('treats CRLF only inside a template as mixed source and leaves existing LF intact', async () => {
  const source =
    'const text = `first\r\nsecond`;\nconsole.info(text);\nconsole.info(2);\n';
  const expected =
    'const text = `first\r\nsecond`;\r\n\nconsole.info(text);\r\n\nconsole.info(2);\n';
  const result = await lint(source, 'template-only-crlf.mjs');

  expect(result.output).toBe(expected);

  expect(
    (await lint(expected, 'template-only-crlf.mjs')).output,
  ).toBeUndefined();
});
