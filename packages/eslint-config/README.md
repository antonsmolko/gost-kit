# @gost-kit/eslint-config

ESLint configuration for JavaScript and TypeScript. It checks types, promises,
imports and code structure. Formatting runs separately through Prettier.

## Install

Requires Node 26.x (`^26.0.0`), ESLint `^10.14.0` and TypeScript `^5.9.3`.
The example uses jiti to load a TypeScript ESLint config, and globals to declare
browser globals. @types/node supplies types for the config's Node APIs.

```sh
npm install -D @gost-kit/eslint-config eslint typescript jiti globals @types/node
```

## Configure

Create `eslint.config.ts` at your project root:

```ts
import { createConfig } from '@gost-kit/eslint-config';
import globals from 'globals';

export default [
  ...createConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
];
```

TypeScript files must belong to a discoverable tsconfig. For a new project,
this is a minimal `tsconfig.json`:

```json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts", "eslint.config.ts"]
}
```

```sh
npx eslint .
npx eslint . --fix
```

Existing projects should use their own compiler options. Include TSX files
and a suitable jsx setting when needed. The absolute tsconfigRootDir is the
consumer project root; relative roots are rejected. Project Service finds the
nearest project. Missing/excluded TypeScript files produce parser errors.
JavaScript/JSX does not require a TypeScript project.

## Rules and overrides

If the project depends on `@gost-kit/common`, pass `common: true` to
`createConfig` to enable autofixable rules for nullish type aliases and guards.

The complete rule list and options are in [RULES.md](RULES.md).
Enabled rules are errors, including in tests. The configuration covers
js/jsx/mjs/cjs and ts/tsx/mts/cts files, without imposing an application layout.

Policies include braces, block-bodied arrows, spacing before if/return, type
imports, merged imports, safe promises and exhaustive switches. Adjacent
declarations/exports may form a group. Named exports are required except in
known eslint/prettier/vite/vitest/playwright/rollup/webpack config files;
default imports remain allowed.

Parameters/properties cannot be assigned. This does not prove the absence of
mutation through methods. await in loops, ++/-- and for...of are reported;
keep necessary sequential work explicit with a targeted override. Only unused
arguments prefixed with an underscore are exempt; ordinary variables are not.
any and non-null assertions are errors. Necessary type assertions are permitted.

Append overrides after createConfig:

```ts
{
  files: ['scripts/ordered-migration.ts'],
  rules: { 'no-await-in-loop': 'off' },
}
```

This is an additional array entry in eslint.config.ts. Projects own environment
globals, aliases/resolvers, framework presets and generated-source ignores.
node_modules, dist, coverage, test-results and playwright-report are ignored.
No blanket test exception is applied.

## Prettier

The config disables conflicting rules with eslint-config-prettier. It does not
run Prettier as an ESLint rule. Install
[@gost-kit/prettier-config](https://www.npmjs.com/package/@gost-kit/prettier-config)
separately, then use:

```sh
npx eslint . --fix
npx prettier . --write
npx eslint . --max-warnings=0
npx prettier . --check
```

## Framework adapters

createTypeScriptPolicy({ tsconfigRootDir }) returns the same composed rules,
plugins and TypeScript parser options without file selectors. An adapter chooses
its files/parser and retains framework options. For Svelte, use
[@gost-kit/eslint-config-svelte](https://www.npmjs.com/package/@gost-kit/eslint-config-svelte),
which already includes this baseline.

The default import resolver is included upstream. If configuring the legacy
eslint-import-resolver-node fallback, install that optional peer yourself.

## Store import boundaries (opt-in)

`createStoreBoundaryPolicies` supplies GOST store policies for
`eslint-plugin-boundaries` **7.0.0**, declared as a peer dependency. Install that
exact version in the application and register the plugin there; the GOST config
does not register it. The peer contract and policy tests cover 7.0.0; upgrade
them together when adopting another version.

```sh
npm install --save-dev --save-exact eslint-plugin-boundaries@7.0.0
```

The helper does not enable architecture rules by default
or replace the application's layer matrix. Configure the plugin, resolver and
`boundaries/elements` as usual, then map application roles and entrypoints:

```ts
import { createStoreBoundaryPolicies } from '@gost-kit/eslint-config';

const storeFile = (fileInternalPath: string) => {
  return { element: { types: 'store', fileInternalPath } };
};

const storePolicies = createStoreBoundaryPolicies({
  store: { element: { types: 'store' } },
  publicApi: storeFile('index.ts'),
  stateFactory: storeFile('fc/state.ts'),
  fcTypes: storeFile('fc/{action,effect,state}.ts'),
  bootstrap: storeFile('{bootstrap,provider,create-store}.ts'),
  components: {
    file: { path: 'src/{app,pages,widgets,features,entities}/**/*.svelte' },
  },
  middleware: { file: { path: 'src/**/*.mdw.ts' } },
  reducers: { file: { path: 'src/**/domain/fc/reducer.ts' } },
  reducerTests: { file: { path: 'src/**/domain/fc/reducer.test.ts' } },
  compositionRoots: { file: { path: 'src/app/composition/**' } },
});
```

Only `store` is required. Omit roles and target entrypoints the application
does not use; an allowance is emitted only when both its source role and target
are present. Composition roots receive only the supplied target entrypoints.
No never-match placeholder selectors are needed.

These selectors are examples: `store` must match your entire classified store,
including its private modules. Supply your own existing element types, directory
roles and public entrypoints. Composition roots are assembly modules rather
than an exception for a particular `App.svelte`; they may be TypeScript or
Svelte. A selector may also be an array, using the plugin's public entity
selector format.

Append the returned fragments **after** your project policies, in the same rule:

```ts
'boundaries/dependencies': ['error', {
  default: 'disallow',
  policies: [...projectPolicies, ...storePolicies],
}],
```

Boundaries 7.0.0 uses last-match precedence. The helper first denies incoming store
imports and then grants the narrow role-based accesses below. Later broad
allowances could undo that restriction. ESLint replaces rule options across
flat-config entries; a second `boundaries/dependencies` config would replace
the matrix rather than merge policy arrays.

Before adopting the helper:

1. Inventory all existing policies that allow imports into the store, including
   bootstrap, middleware types, reducer types and test factories.
2. Represent each required allowance in the role mapping. For example, an
   existing application-root-to-bootstrap allowance needs both the root's
   `compositionRoots` selector and the target's `bootstrap` selector.
3. Append the helper policies and lint the consumers and composition roots
   before removing their old allowances or temporary disables.

The initial store deny overrides **every earlier incoming store allowance**,
not just broad ones. A legitimate allowance omitted from the role mapping will
stop working. Conversely, a helper allowance supersedes an earlier deliberate
store prohibition for that same role. Inventory intentional freezes and denies
as well as allowances. If a stricter application restriction must prevail,
append that narrow `disallow` after the helper. Non-store policies remain in force. Do not recover a missing role
by appending an unrestricted store allow after the helper.

| Role                 | Store access                                                                       |
| -------------------- | ---------------------------------------------------------------------------------- |
| Business component   | Public context API (`useStore`)                                                    |
| Middleware           | Public store API through `import type`, including `RootStore`                      |
| Reducer              | Root FC type entrypoints through `import type`                                     |
| Reducer test         | Root state factory and root FC type entrypoints                                    |
| Composition root     | Public API, root FC types/state factory and bootstrap/provider/factory entrypoints |
| Store implementation | Its own internal modules                                                           |

Use `import type { RootStore } from '$store'` for middleware. Boundaries 7
classifies `import { type RootStore }` as a value import; the helper rejects it
as well as mixed type/value imports. Imports containing runtime values belong
in components or composition roots, not middleware. Middleware receives the
existing store through its context argument and does not call Svelte context.

Keep the context entrypoint limited to its intended public API. The policy
checks modules and import kind, not individual exported names, function calls
or store instance identity. Root factory access does not permit provider or
bootstrap access in tests. It does not grant arbitrary tests access to a factory.

This policy grants no imports from application source into `e2e`. Keep that
edge forbidden by the application's dependency matrix. If a root effect needs
route-name types currently owned by a test stand, move the route contract or
composition to the appropriate source module; do not allow the test dependency.
Shared/UI-Kit modules outside the consumer/assembly roles remain unable to
import the application store. Existing non-store layer rules are unchanged.

## Statement spacing

Statement-padding autofixes preserve CRLF in TypeScript and JavaScript when the
source contains CRLF; otherwise they keep LF. In mixed files, only generated
edits use CRLF: existing text, comments and template literal contents stay intact.
This detection includes CRLF inside a literal. Such input is treated as mixed
source even if its statement separators use LF; new edits use CRLF and existing
LF remains. The wrapper does not convert mixed source to a uniform style, and
CR-only files are outside this correction.

Only `@stylistic/padding-line-between-statements` receives this fix-text wrapper.
Other Stylistic rules retain their upstream newline behavior. Padding fixes add
or remove blank lines; they do not re-indent statements when splitting inline
code. Use the project's formatter for indentation.

The shared config registers Stylistic and enables
`@stylistic/padding-line-between-statements` at error level. The application
needs no local rule block or Stylistic plugin registration.

The config owns a wrapped `@stylistic` plugin. When adding an upstream Stylistic
preset, append `{ rules: stylistic.configs.recommended.rules }` rather than the
whole preset: registering the original plugin again causes ESLint's
`Cannot redefine plugin "@stylistic"` error. Rules-only options/severity overrides
continue to work. The config-owned plugin exposes no upstream presets; take
those rules from the original Stylistic import.

Adjacent variable declarations may stay together. Blank lines separate them
from executable statements, surround function declarations, and separate
adjacent expression statements, including calls and `await`. Existing spacing
before `if`/`return` and grouping of adjacent exports are preserved. This includes adjacent exported
function declarations; ordinary function declarations are separated.

```ts
const api = apiMock();
const pending = deferred();

api.me.mockReturnValue(pending.promise);

const session = createSession(api);
const boot = session.start();

await boot;
```

Run `eslint . --fix` to apply the policy. Prettier preserves the blank lines
but does not insert them on its own. This is a lint-policy change for existing
consumers: new diagnostics require an autofix pass after upgrading. Object-field
layout remains controlled by its existing rule; this change adds no object
formatting policy.

For Svelte script support and generated-source exclusions, see the
[Svelte config documentation](https://github.com/antonsmolko/gost-kit/tree/main/packages/eslint-config-svelte#statement-spacing).

## Frontend and FSD profiles

Existing calls keep the base policy. Opt into the frontend policy to get browser,
Node tooling and Vitest environments, recommended typed correctness and source
maintainability checks without importing upstream configs or registering plugins:

```ts
import { createConfig } from '@gost-kit/eslint-config';

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  common: true,
  profiles: ['frontend', 'fsd'],
  project: {
    generated: ['src/shared/ui/**'],
    typescript: {
      defaultProject: 'tsconfig.node.json',
      allowDefaultProject: ['*.config.ts'],
    },
  },
  fsd: {
    stores: [
      {
        path: 'src/store',
        publicApi: 'index.ts',
        stateFactory: 'fc/state.ts',
        fcTypes: 'fc/{action,effect,state}.ts',
        bootstrap: 'bootstrap.ts',
        components: ['src/features/**/*.svelte'],
        middleware: ['src/features/**/*.mdw.ts'],
        reducers: ['src/features/**/domain/fc/reducer.ts'],
        reducerTests: ['src/features/**/domain/fc/reducer.test.ts'],
        compositionRoots: ['src/app/bootstrap.ts'],
      },
    ],
  },
});
```

FSD is optional: use `profiles: ['frontend']` for applications with another
architecture. Its boundaries peer is exactly `eslint-plugin-boundaries@7.0.0`;
install it explicitly with strict peer managers. The config owns plugin
registration and its runtime TypeScript resolver `4.4.5` and globals `17.12.0`.
Do not register boundaries or append another recommended TS/Svelte config.

`ProjectOptions` declares `source`, `browser`, `node`, `tests`, `generated`,
`ignores`, `defaultExports`, `iteration`, `sequentialAsync`, `mutableCounters`,
`typescript` and `guard` roles. Paths/globs are relative to `tsconfigRootDir`;
source defaults to `src/**/*.{ts,svelte}`, tests to `src/**/*.test.ts` and
`src/setupTests.ts`. Node defaults cover root JS/TS configs, e2e TS and scripts. Profile scopes are
rooted at `tsconfigRootDir` even when ESLint runs from a monorepo parent.
`source` is the complete authored-source scope: include `.svelte` in it when
using Svelte (for example `client/**/*.{ts,svelte}`); TS-only patterns do not
implicitly select components elsewhere.
Generated source keeps recommended checks but skips typed and authored rules.
Generated shared UI keeps its import freedom except access to root stores and
production-to-stand dependencies.

`FsdOptions` declares a source `root` (default `src`), optional UI root `ui`,
`rootFiles`, special `modules` with semantic roles and `stores`. Standard FSD
layers use public `index.ts` entrypoints. Specific nested modules take precedence. Declared feature scopes are owned by
their group/store by default; `public: true` exposes a standalone custom feature.

The app can import the public index of a module with role `routing`.
A feature can expose a separate entry such as `routing: 'app/routing/index.ts'`
to the app and each stand's declared `routingRegistry`. The config rejects
`index.ts` and `/index.ts` as routing entries to keep the feature's main index
separate. For a module path like `src/features/accounts/*`, each matching slice
exposes its own routing entry.

Declare the router as a separate module with `role: 'routing'` to prevent it
from importing feature entries. Router files within the ordinary app layer
inherit the app's permissions.

Aliases are read from tsconfig. Set `fsd.tsconfig` to a nonstandard source
project file or the relevant project in a solution-style layout; the same path
is used by alias policy and resolver. Missing or invalid configs throw an error
with the filename and cause. Valid projects without aliases need no alias rule. Relative imports within a module stay available;
deep alias imports must use a public entry. Unknown source files are errors.
Store consumer roles are optional; omitted roles grant no access. Middleware
receives type-only public store imports; reducer tests can use `fc/state.ts`.
Public/types/state/bootstrap entrypoints are explicit opt-ins: omitting an
entrypoint grants no corresponding access, even if a conventional file exists.
`publicConsumers` is an explicit legacy public-context role; narrower FC roles
retain their restrictions even if those globs overlap. Routing/middleware modules
and scopes owned by another store do not inherit that legacy access.

The frontend profile uses warnings for complexity (10), nesting (4), function
length (80) and parameters (4), preserving the existing source policy. Other
checks remain errors. No profile is added implicitly by `common: true`.

See the [complete ASC Admin migration and verification](https://github.com/antonsmolko/gost-kit/tree/main/docs/migrations/85-asc-admin)
for a full project config and the mapping of all former local blocks.

## Framework adapter API

`applyConfigProfiles(options, unprofiledLayers, syntaxRecommendations?)` is a
public composition API for framework adapters such as eslint-config-svelte.
Applications use `createConfig` or `createSvelteConfig` instead.

Build the unprofiled layers with `createConfig({ tsconfigRootDir, common })`,
append the framework's parser/owned rules, then call this helper exactly once.
Pass framework syntax recommendations as the third argument so generated files
retain them while authored rules are excluded. The helper owns profile ordering,
project-relative `basePath`, generated exceptions and final FSD restrictions.
Do not pass layers already produced by a factory with profiles enabled.
