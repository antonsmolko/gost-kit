import { beforeAll, expect, test } from 'vitest';
import { Linter, type Rule } from 'eslint';
import * as parser from 'svelte-eslint-parser';
import ts from 'typescript-eslint';
import { compile } from 'svelte/compiler';
import { createSvelteConfig } from './create-svelte-config';
import { adaptStatementPadding } from './adapt-statement-padding';

const ruleId = '@stylistic/padding-line-between-statements';
const linter = new Linter();
let config: Linter.Config;

beforeAll(async () => {
  const layers = await createSvelteConfig({
    tsconfigRootDir: import.meta.dirname,
  });

  const padding = layers.find((layer) => {
    return layer.rules?.[ruleId];
  })?.rules?.[ruleId];

  if (!padding) {
    throw new Error('The public Svelte factory must supply statement padding');
  }

  config = {
    files: ['**/*.svelte'],
    languageOptions: {
      parser,
      parserOptions: { parser: ts.parser },
    },
    plugins: Object.assign(
      {},
      ...layers.map((layer) => {
        return layer.plugins;
      }),
    ),
    rules: {
      'no-console': 'error',
      [ruleId]: padding,
    },
  };
});

const verify = (source: string, rules: Linter.RulesRecord = {}) => {
  return linter.verify(
    source,
    {
      ...config,
      rules: {
        ...config.rules,
        'no-console': 'off',
        ...rules,
      },
    },
    {
      filename: 'Fixture.svelte',
    },
  );
};

const fix = (source: string) => {
  return linter.verifyAndFix(source, config, { filename: 'Fixture.svelte' });
};

test.each([
  [
    'legacy reactive call statements',
    '<script>\n$: console.info(1);\n$: console.info(2);\n</script>',
    '<script>\n$: console.info(1);\n\n$: console.info(2);\n</script>',
    1,
  ],
  [
    'reactive and ordinary call statements',
    '<script>\n$: console.info(1);\nconsole.info(2);\n</script>',
    '<script>\n$: console.info(1);\n\nconsole.info(2);\n</script>',
    1,
  ],
  [
    'declarations, object fields and markup',
    `<script lang="ts">\nconst first = {\n  a: 1,\n  b: 2,\n};\nlet second = 2;\nvar third = 3;\nconsole.info(first);\nconsole.info(second, third);\n</script>\n<p>{first.a}</p>\n<style>p { color: red; }</style>`,
    `<script lang="ts">\nconst first = {\n  a: 1,\n  b: 2,\n};\nlet second = 2;\nvar third = 3;\n\nconsole.info(first);\n\nconsole.info(second, third);\n</script>\n<p>{first.a}</p>\n<style>p { color: red; }</style>`,
    2,
  ],
  [
    'module and instance scopes with nested blocks',
    `<script module lang="ts">\nexport const first = 1;\nexport const second = 2;\nconsole.info(first);\nconsole.info(second);\n</script>\n<script lang="ts">\nconst run = () => {\nconsole.info(1);\nconsole.info(2);\n};\nconsole.info(run);\nconsole.info(3);\n</script>\n<p>Keep</p>`,
    `<script module lang="ts">\nexport const first = 1;\nexport const second = 2;\n\nconsole.info(first);\n\nconsole.info(second);\n</script>\n<script lang="ts">\nconst run = () => {\nconsole.info(1);\n\nconsole.info(2);\n};\n\nconsole.info(run);\n\nconsole.info(3);\n</script>\n<p>Keep</p>`,
    5,
  ],
  [
    'inline JavaScript',
    '<script>console.info(1);console.info(2);</script><p>Keep</p>',
    '<script>console.info(1);\n\nconsole.info(2);</script><p>Keep</p>',
    1,
  ],
  [
    'comments and next-line suppression targets',
    '<script>\nconsole.info(1); // trailing\n// eslint-disable-next-line no-console\nconsole.info(2);\n</script><p>Keep</p>',
    '<script>\nconsole.info(1); // trailing\n\n// eslint-disable-next-line no-console\nconsole.info(2);\n</script><p>Keep</p>',
    1,
  ],
  [
    'CRLF',
    '<script>\r\nconsole.info(1);\r\nconsole.info(2);\r\n</script>',
    '<script>\r\nconsole.info(1);\r\n\r\nconsole.info(2);\r\n</script>',
    1,
  ],
])('fixes %s through the existing rule', (_, source, expected, count) => {
  const diagnostics = verify(source, { 'no-console': 'error' }).filter(
    ({ ruleId: id }) => {
      return id === ruleId;
    },
  );

  expect(diagnostics).toHaveLength(count);

  const result = fix(source);

  expect(result.output).toBe(expected);

  expect(fix(expected).fixed).toBe(false);

  compile(result.output, { filename: 'Fixture.svelte' });
});

test.each([
  '<script module>console.info(1);</script><script>console.info(2);</script>',
  '<script></script><p>Keep</p>',
  '<p>Keep</p>',
  '<script>\nconst first = 1;\nconst second = 2;\n</script>',
])('does not pair statements across scripts or touch markup: %s', (source) => {
  expect(verify(source)).toEqual([]);

  expect(fix(source).fixed).toBe(false);
});

test('preserves upstream options, severity, selectors and directive prologues', () => {
  const source =
    '<script>\n"use strict";\nconsole.info(1);\nconsole.info(2);\n</script>';

  expect(verify(source)).toHaveLength(1);

  expect(verify(source, { [ruleId]: 'off' })).toEqual([]);

  expect(
    verify(source, {
      [ruleId]: [
        'warn',
        {
          blankLine: 'always',
          prev: { selector: 'ExpressionStatement' },
          next: { selector: 'ExpressionStatement' },
        },
      ],
    }),
  ).toEqual([
    expect.objectContaining({
      ruleId,
      severity: 1,
      line: 3,
    }),
    expect.objectContaining({
      ruleId,
      severity: 1,
      line: 4,
    }),
  ]);

  const padded = '<script>console.info(1);\n\nconsole.info(2);</script>';
  const never: Linter.Config = {
    ...config,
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
  };

  expect(
    linter.verifyAndFix(padded, never, { filename: 'Fixture.svelte' }).output,
  ).toBe('<script>console.info(1);\nconsole.info(2);</script>');
});

test('leaves original script nodes and parents visible to other rules', () => {
  const originals: object[] = [];
  const observer: Rule.RuleModule = {
    create: () => {
      return {
        'SvelteScriptElement > :matches(ExpressionStatement, SvelteReactiveStatement)':
          (node: Rule.Node) => {
            expect(node.parent?.type).toBe('SvelteScriptElement');

            originals.push(node);
          },
        'Program:exit': (program) => {
          const script = program
            .body[0] as unknown as parser.AST.SvelteScriptElement;

          expect(script.body).toEqual(originals);

          expect(script.body[0].type).toBe('SvelteReactiveStatement');

          script.body.forEach((node, index) => {
            expect(node).toBe(originals[index]);

            expect((node as Rule.Node).parent).toBe(script);
          });
        },
      };
    },
  };
  const messages = linter.verify(
    '<script>$: console.info(0);console.info(1);console.info(2);</script>',
    {
      ...config,
      plugins: {
        ...config.plugins,
        observer: { rules: { ast: observer } },
      },
      rules: {
        ...config.rules,
        'no-console': 'off',
        'observer/ast': 'error',
      },
    },
    { filename: 'Fixture.svelte' },
  );

  expect(originals).toHaveLength(3);

  expect(messages).toEqual([
    expect.objectContaining({ ruleId }),
    expect.objectContaining({ ruleId }),
  ]);
});

test('keeps suppression attached to its original statement after fixing', () => {
  const source =
    '<script>\nconsole.info(1); // trailing\n// eslint-disable-next-line no-console\nconsole.info(2);\n</script>';
  const messages = verify(fix(source).output, { 'no-console': 'error' });

  expect(messages).toEqual([
    expect.objectContaining({
      ruleId: 'no-console',
      line: 2,
    }),
  ]);

  expect(
    verify(
      '<script>\nconsole.info(1);\n// eslint-disable-next-line @stylistic/padding-line-between-statements\nconsole.info(2);\n</script>',
    ),
  ).toEqual([]);
});

test.each([
  ['LF', '\n'],
  ['CRLF', '\r\n'],
])(
  'removes root and nested padding without changing %s line endings',
  (_, newline) => {
    const source = [
      '<script>',
      'const run = () => {',
      'console.info(1);',
      '',
      'console.info(2);',
      '};',
      '',
      'run();',
      '</script>',
    ].join(newline);
    const expected = [
      '<script>',
      'const run = () => {',
      'console.info(1);',
      'console.info(2);',
      '};',
      'run();',
      '</script>',
    ].join(newline);
    const never: Linter.Config = {
      ...config,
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
    };
    const result = linter.verifyAndFix(source, never, {
      filename: 'Fixture.svelte',
    });

    expect(result.output).toBe(expected);

    expect(result.messages).toEqual([]);

    expect(
      linter.verifyAndFix(expected, never, { filename: 'Fixture.svelte' })
        .fixed,
    ).toBe(false);

    compile(result.output, { filename: 'Fixture.svelte' });
  },
);

test.each(['BlockStatement', 'BlockStatement:exit'])(
  'reports incompatible Stylistic listeners when %s is missing',
  (missing) => {
    const layer = adaptStatementPadding({
      files: ['**/*.svelte'],
      languageOptions: { parser },
      plugins: {
        '@stylistic': {
          rules: {
            'padding-line-between-statements': {
              create: () => {
                return missing === 'BlockStatement'
                  ? { 'BlockStatement:exit': () => {} }
                  : { BlockStatement: () => {} };
              },
            },
          },
        },
      },
      rules: { [ruleId]: 'error' },
    });

    expect(() => {
      return linter.verify('<script>console.info(1);</script>', layer, {
        filename: 'Fixture.svelte',
      });
    }).toThrow(
      'Svelte statement padding requires Stylistic BlockStatement scope listeners',
    );
  },
);
