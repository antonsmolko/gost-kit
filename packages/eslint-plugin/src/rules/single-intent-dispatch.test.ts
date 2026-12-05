import { afterAll, describe, test, expect } from 'vitest';
import { RuleTester } from '@typescript-eslint/rule-tester';
import { ESLint } from 'eslint';
import * as svelte from 'svelte-eslint-parser';
import ts from 'typescript-eslint';
import { compile } from 'svelte/compiler';
import { mkdtempSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plugin } from '../index';
import { singleIntentDispatch } from './single-intent-dispatch';

const root = mkdtempSync(join(tmpdir(), 'gost-intent-rule-'));

symlinkSync(
  fileURLToPath(new URL('../../../../node_modules', import.meta.url)),
  join(root, 'node_modules'),
  'dir',
);

writeFileSync(
  join(root, 'tsconfig.json'),
  JSON.stringify({
    compilerOptions: {
      strict: true,
      target: 'ES2024',
      module: 'ESNext',
      moduleResolution: 'Bundler',
      types: ['svelte'],
      allowJs: true,
    },
    include: ['**/*.ts', '**/*.svelte', '**/*.js'],
  }),
);

writeFileSync(
  join(root, 'aliases.ts'),
  "export type { Dispatch as Send } from '@gost-kit/common';",
);

const prelude = `import Ui from './Ui.svelte';
import type { Dispatch, Store, AsyncTap, AsyncFn, DispatchArguments } from '@gost-kit/common';
type Action = { type: 'OneAction' } | { type: 'TwoAction' } | { type: 'EmailAction'; payload: string } | { type: 'PageAction'; payload: number };
declare const send: Dispatch<Action>;
declare const store: Store<{ value: number }, Action>;
declare const ready: boolean;
`;
const one = "void send('root/OneAction');";
const two = "void send('root/TwoAction');";
let counter = 0;
const fixture = (
  script: string,
  template = '<Ui onconfirm={handle} />',
  module = '',
) => {
  const filename = join(root, `Case${counter}.svelte`);

  counter += 1;

  const code = `${module}<script lang="ts">${prelude}${script}</script>${template}`;

  compile(code, { filename });

  writeFileSync(filename, code);

  return {
    filename,
    code,
  };
};

afterAll(() => {
  rmSync(root, {
    recursive: true,
    force: true,
  });
});

RuleTester.afterAll = afterAll;

RuleTester.describe = describe;

RuleTester.it = test;

RuleTester.itOnly = test.only;

const valid = [
  fixture("const handle = () => { void send({ action: 'root/OneAction' }); };"),
  fixture(
    "const handle = (page: number) => { void send('root/PageAction', page); };",
  ),
  fixture(
    "declare const consume: (value: Promise<void>) => (() => void) | undefined; const handle = () => { consume(send('root/OneAction'))?.(); };",
  ),
  fixture(
    "declare const data: {name: string} | undefined; const handle = () => { void send('root/EmailAction', String(data?.name)); };",
  ),
  fixture(
    "declare const accept: (value: Promise<void>) => unknown; const handle = () => { (store?.state, accept)(send('root/OneAction')); };",
  ),

  fixture(
    `declare const details: {name: string} | undefined; const handle = () => { const value = details?.name; void value; ${one} };`,
  ),
  fixture(
    "const handle = () => { void send('root/OneAction')?.then(() => {}); };",
  ),
  fixture(
    "const handle = () => { void (store?.dispatch)('root/OneAction'); };",
  ),

  fixture(
    "const handle = (email = '') => { void send('root/EmailAction', email); };",
  ),
  fixture(`const handle = (deferred = () => { ${one} ${two} }) => { ${one} };`),

  fixture(
    `const handle = () => { class Deferred { value = send('root/OneAction'); } ${one} };`,
  ),
  fixture(
    `const handle = () => { type Dispatch<T> = (action: T) => Promise<void>; const dispatch: Dispatch<Action> = async () => {}; void dispatch({type:'OneAction'}); void dispatch({type:'TwoAction'}); };`,
  ),
  fixture(
    `const values = ['one']; const handle = () => { ${one} ${two} };`,
    '{#each values as value (value)}{@const handle = () => {}}<Ui onconfirm={handle} />{/each}',
  ),
  fixture(
    `const handle = () => { ${one} }; function unused() { const handle = () => { ${one} ${two} }; return handle; }`,
  ),

  fixture(`const handle = () => { ${one} };`),
  fixture(`const handle = async () => { await send('root/OneAction'); };`),
  fixture(
    "const handle = (email: string) => { void send('root/EmailAction', email); };",
    '<Ui onemailchange={handle} />',
  ),
  fixture(
    `const handle = () => { ${one} }; const alias = handle;`,
    '<Ui onConfirm={alias} />',
  ),
  fixture(
    `const effector = () => { ${one} ${two} }; const handle = () => { ${one} };`,
  ),
  fixture(
    `const handle = () => { const deferred = () => { if (ready) { ${one} ${two} } }; ${one} };`,
  ),
  fixture(
    `const handle = () => { class Model { run() { ${one} ${two} } } ${one} };`,
  ),
  fixture(
    "const dispatch = (_action: Action) => {}; const handle = () => { if (ready) { dispatch({ type: 'OneAction' }); } dispatch({ type: 'TwoAction' }); };",
  ),
  fixture(
    "type Dispatch<T> = (value: T) => Promise<void>; declare const other: Dispatch<Action>; const handle = () => { void other({ type: 'OneAction' }); void other({ type: 'TwoAction' }); };"
      .replace('type Dispatch<T>', 'type LocalDispatch<T>')
      .replace('other: Dispatch<Action>', 'other: LocalDispatch<Action>'),
  ),
  fixture(
    "declare const other: AsyncTap<Action>; const handle = () => { void other({ type: 'OneAction' }); void other({ type: 'TwoAction' }); };",
  ),
  fixture(
    "declare const other: Dispatch<Action> | AsyncFn<DispatchArguments<Action>>; const handle = () => { void other('root/OneAction'); void other('root/TwoAction'); };",
  ),
  fixture(
    'declare const other: any; const handle = () => { other(); other(); };',
  ),
  fixture(
    'declare const presenter: { confirm: () => void };',
    '<Ui onconfirm={presenter.confirm} />',
  ),
  fixture(`const handle = () => { ${one} ${two} };`, '<Ui confirm={handle} />'),
  fixture(
    `const handle = () => { ${one} ${two} };`,
    '<p>Not an event handler</p>',
  ),
  fixture(
    'const title = "Ready";',
    '<Ui onconfirm={handle} />',
    `<script lang="ts" module>import type { Dispatch } from '@gost-kit/common'; declare const send: Dispatch<{type:'OneAction'}>; const handle = () => { void send('root/OneAction'); void send('root/OneAction'); };</script>`,
  ),
];
const invalid = [
  [
    'object calls',
    "const handle = () => { void send({ action: 'root/OneAction' }); void send({ action: 'root/TwoAction' }); };",
    'multipleDispatch',
  ],
  [
    'object action choice',
    "const handle = () => { void send({ action: ready ? 'root/OneAction' : 'root/TwoAction' }); };",
    'conditionalDispatch',
  ],
  [
    'optional outer call argument',
    "declare const maybe: ((value: Promise<void>) => unknown) | undefined; const handle = () => { void maybe?.(send('root/OneAction')); };",
    'conditionalDispatch',
  ],
  [
    'optional member argument',
    "declare const maybe: { consume: (value: Promise<void>) => unknown } | undefined; const handle = () => { void maybe?.consume(send('root/OneAction')); };",
    'conditionalDispatch',
  ],
  [
    'optional computed key',
    "declare const maybe: Record<string, unknown> | undefined; const handle = () => { void maybe?.[String(send('root/OneAction'))]; };",
    'conditionalDispatch',
  ],
  [
    'earlier optional access before computed key',
    "declare const maybe: { values: Record<string, unknown> } | undefined; const handle = () => { void maybe?.values[String(send('root/OneAction'))]; };",
    'conditionalDispatch',
  ],

  [
    'optional store access',
    "declare const maybe: Store<{value:number}, Action> | undefined; const handle = () => { void maybe?.dispatch('root/OneAction'); };",
    'conditionalDispatch',
  ],
  [
    'optional dispatch call',
    "declare const maybe: Dispatch<Action> | undefined; const handle = () => { void maybe?.({type:'OneAction'}); };",
    'conditionalDispatch',
  ],
  [
    'optional member call',
    "const handle = () => { void store.dispatch?.('root/OneAction'); };",
    'conditionalDispatch',
  ],
  [
    'optional earlier call in chain',
    "declare const locator: {getStore: () => Store<{value:number}, Action>} | undefined; const handle = () => { void locator?.getStore().dispatch('root/OneAction'); };",
    'conditionalDispatch',
  ],

  [
    'satisfies callback',
    `const handle = (() => { ${one} ${two} }) satisfies (() => void);`,
    'multipleDispatch',
  ],
  [
    'satisfies alias',
    `const original = () => { ${one} ${two} }; const handle = original satisfies (() => void);`,
    'multipleDispatch',
  ],
  [
    'default parameter cascade',
    `const handle = (pending = send('root/OneAction')) => { ${two} };`,
    'multipleDispatch',
  ],
  [
    'default parameter conditional dispatch',
    "const handle = (pending = send('root/OneAction')) => { void pending; };",
    'conditionalDispatch',
  ],
  ...['??=', '&&=', '||='].map((operator) => {
    return [
      `logical assignment ${operator}`,
      `let pending: Promise<void> | undefined; const handle = () => { pending ${operator} send('root/OneAction'); };`,
      'conditionalDispatch',
    ] as const;
  }),

  [
    'static field executes',
    `const handle = () => { class Active { static value = send('root/OneAction'); } ${one} };`,
    'multipleDispatch',
  ],
  [
    'for of',
    `const handle = () => { for (const value of [1]) { ${one} } };`,
    'conditionalDispatch',
  ],
  [
    'for in',
    `const handle = () => { for (const value in {a:1}) { ${one} } };`,
    'conditionalDispatch',
  ],

  ['sequential', `const handle = () => { ${one} ${two} };`, 'multipleDispatch'],
  [
    'exclusive branches',
    `const handle = () => { if (ready) { ${one} } else { ${two} } };`,
    'multipleDispatch',
  ],
  [
    'guard',
    `const handle = () => { if (!ready) { return; } ${one} };`,
    'conditionalDispatch',
  ],
  [
    'if',
    `const handle = () => { if (ready) { ${one} } };`,
    'conditionalDispatch',
  ],
  [
    'switch',
    `const handle = () => { switch (ready) { case true: ${one} break; } };`,
    'conditionalDispatch',
  ],
  [
    'for',
    `const handle = () => { for (let i = 0; i < 2; i++) { ${one} } };`,
    'conditionalDispatch',
  ],
  [
    'while',
    `const handle = () => { while (ready) { ${one} } };`,
    'conditionalDispatch',
  ],
  [
    'do while',
    `const handle = () => { do { ${one} } while (ready); };`,
    'conditionalDispatch',
  ],
  [
    'ternary action',
    "const handle = () => { void send(ready ? 'root/OneAction' : 'root/TwoAction'); };",
    'conditionalDispatch',
  ],
  [
    'short circuit',
    "const handle = () => { ready && send('root/OneAction'); };",
    'conditionalDispatch',
  ],
  [
    'store member',
    "const handle = () => { void store.dispatch('root/OneAction'); void store.dispatch('root/TwoAction'); };",
    'multipleDispatch',
  ],
  [
    'const dispatch alias',
    `const dispatch = send; const handle = () => { void dispatch('root/OneAction'); void dispatch('root/TwoAction'); };`,
    'multipleDispatch',
  ],
  [
    'destructured dispatch',
    "const { dispatch } = store; const handle = () => { void dispatch('root/OneAction'); void dispatch('root/TwoAction'); };",
    'multipleDispatch',
  ],
  [
    'type alias',
    `type Alias<T extends Action> = Dispatch<T>; declare const dispatch: Alias<Action>; const handle = () => { void dispatch('root/OneAction'); void dispatch('root/TwoAction'); };`,
    'multipleDispatch',
  ],
  [
    'reexport type',
    "import type { Send } from './aliases'; declare const dispatch: Send<Action>; const handle = () => { void dispatch('root/OneAction'); void dispatch('root/TwoAction'); };",
    'multipleDispatch',
  ],
  [
    'nullable',
    "declare const dispatch: Dispatch<Action> | undefined; const handle = () => { void dispatch?.('root/OneAction'); void dispatch?.('root/TwoAction'); };",
    'multipleDispatch',
  ],
  ['named function', `function handle() { ${one} ${two} }`, 'multipleDispatch'],
  [
    'handler alias',
    `const original = () => { ${one} ${two} }; const handle = original;`,
    'multipleDispatch',
  ],
  [
    'inferred Store',
    "import { createStore } from '@gost-kit/svelte'; const app = createStore({ initState: () => ({value:0}), reducer: (state, _action: Action) => ({ state, effects: [] }), effector: async () => {} }); const handle = () => { void app.dispatch('root/OneAction'); void app.dispatch('root/TwoAction'); };",
    'multipleDispatch',
  ],
] as const;

new RuleTester({
  languageOptions: {
    parser: svelte,
    parserOptions: {
      parser: ts.parser,
      projectService: true,
      tsconfigRootDir: root,
      extraFileExtensions: ['.svelte'],
    },
  },
}).run('single-intent-dispatch', singleIntentDispatch, {
  valid,
  invalid: [
    {
      ...fixture(
        '',
        `<Ui onConfirm={(() => { ${one} ${two} }) satisfies (() => void)} />`,
      ),
      name: 'inline satisfies callback',
      output: null,
      errors: [{ messageId: 'multipleDispatch' }],
    },
    {
      ...fixture(
        `const onConfirm = () => { ${one} ${two} };`,
        '<Ui {onConfirm} />',
      ),
      name: 'shorthand callback prop',
      output: null,
      errors: [{ messageId: 'multipleDispatch' }],
    },
    ...invalid.map(([name, script, messageId]) => {
      return {
        ...fixture(script),
        name,
        output: null,
        errors: [{ messageId }],
      };
    }),
    {
      ...fixture(
        `const handle = () => { ${one} ${two} };`,
        '<Ui onconfirm={handle} onaccept={handle} />',
      ),
      name: 'handler reported once',
      output: null,
      errors: [{ messageId: 'multipleDispatch' }],
    },
    {
      ...fixture('', `<Ui onConfirm={() => { ${one} ${two} }} />`),
      name: 'inline callback',
      output: null,
      errors: [{ messageId: 'multipleDispatch' }],
    },
    {
      ...fixture(
        `const handle = () => { ${one} ${two} };`,
        '<button on:click={handle}>Go</button>',
      ),
      name: 'legacy event',
      output: null,
      errors: [{ messageId: 'multipleDispatch' }],
    },
    {
      ...fixture(
        `const handle = (event: KeyboardEvent) => { if (event.key !== 'Enter') { return; } ${one} };`,
        '<button onkeydown={handle}>Go</button>',
      ),
      name: 'browser guard has no exception',
      output: null,
      errors: [{ messageId: 'conditionalDispatch' }],
    },
  ],
});

test('enabled typed component requires type services', () => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ['**/*.svelte'],
        languageOptions: {
          parser: svelte,
          parserOptions: { parser: ts.parser },
        },
        plugins: { gost: plugin },
        rules: { 'gost/single-intent-dispatch': 'error' },
      },
    ],
  });

  return expect(
    eslint.lintText(
      '<script lang="ts">const ready = true;</script><p>{ready}</p>',
      { filePath: 'Missing.svelte' },
    ),
  ).rejects.toThrow(/type information|parserOptions|type-aware/);
});

new RuleTester({
  languageOptions: {
    parser: svelte,
    parserOptions: { parser: ts.parser },
  },
}).run('single-intent-dispatch skips untyped scripts', singleIntentDispatch, {
  valid: [
    {
      filename: 'Plain.svelte',
      code: '<script>const send = () => {}; const handle = () => { send(); send(); };</script><button onclick={handle}>Go</button>',
    },
    {
      filename: 'Mixed.svelte',
      code: '<script lang="ts" module>type Action = {type: "OneAction"};</script><script>const send = () => {}; const handle = () => { send(); send(); };</script><button onclick={handle}>Go</button>',
    },
    {
      filename: 'Stateless.svelte',
      code: '<p>Ready</p>',
    },
  ],
  invalid: [],
});

new RuleTester({ languageOptions: { parser: ts.parser } }).run(
  'single-intent-dispatch skips noncomponents',
  singleIntentDispatch,
  {
    valid: ['const send = () => {}; const handle = () => { send(); send(); };'],
    invalid: [],
  },
);
