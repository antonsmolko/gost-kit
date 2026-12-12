# Library ESLint profiles for ASC Admin (#85)

The owner approved extending the existing factories with `frontend` and `fsd`
profiles and requested implementation through a PR. The audited baseline and
complete block inventory are in
[the inventory](2026-12-06-eslint-profiles-85-inventory.md).

## Approach

Keep `createConfig` and `createSvelteConfig`. An optional `profiles` array selects
frontend correctness/maintainability and FSD architecture. Existing calls keep
existing behavior. Separate profile factories were considered but would leave
ordering and plugin assembly to each consumer; the selected approach owns that
composition in the package. No new packages are needed.

`project` contains file roles, TypeScript project paths, generated paths, guard
import routing, and narrowly scoped iteration/counter exceptions. These are data,
not per-rule options. `fsd` contains module ownership, public entrypoints, store
roles, and application assembly paths. No `from/allow/disallow` matrix escapes to
the consuming config.

## Relationship to #80

[The #80 design](2026-12-05-store-boundary-policy-design.md) deliberately rejected
a complete FSD preset while solving only store-consumer permissions. Issue #85
explicitly expands that scope to the entire local ASC Admin policy. This replaces
that earlier non-goal only for the newly selected, opt-in `fsd` profile; it does
not make the generic helper depend on FSD or automatically impose FSD on existing callers.
The generic `createStoreBoundaryPolicies` continues accepting arbitrary selectors
without layer assumptions. The optional profile adds standard FSD conventions
and derives policies from the caller's module/store data. Store entrypoints are
explicit opt-ins, retaining #80's rule that missing roles or targets grant nothing.

## Full proposed ASC Admin config

This is the complete replacement, subject to fixture-driven implementation
refinements that do not alter its policy. It exceeds 80 lines because two
application compositions, two stores, nested auth modules, and seven existing
iteration exceptions coexist. These paths must remain visible; hiding them in a
second local file would not satisfy #85.

```ts
import { createSvelteConfig } from '@gost-kit/eslint-config-svelte';

export default await createSvelteConfig({
  tsconfigRootDir: import.meta.dirname,
  common: true,
  profiles: ['frontend', 'fsd'],
  project: {
    ignores: ['src/shared/api/schema.d.ts'],
    generated: [
      'src/shared/ui/**',
      'src/shared/lib/utils.ts',
      'src/shared/lib/*.svelte.ts',
    ],
    typescript: {
      defaultProject: 'tsconfig.node.json',
      allowDefaultProject: ['*.config.ts', 'e2e/*.ts'],
    },
    browser: [
      'src/**/*.{ts,svelte}',
      'e2e/auth-v2/{main.ts,app/bootstrap-auth-stand.ts}',
      'e2e/auth-v2/**/*.{svelte,svelte.ts}',
    ],
    defaultExports: [
      '*.{config,auth-v2.config}.{js,ts}',
      'src/{main.ts,app/index.ts,features/auth/login/ui/index.ts}',
      'src/{pages,widgets}/*/index.ts',
    ],
    iteration: [
      'src/**/*.test.ts',
      'e2e/auth.spec.ts',
      'scripts/**/*.{js,mjs}',
      'src/app/mdw/create-sequence.ts',
      'src/entities/session/{coordination,session}.ts',
      'src/features/media/media-upload-task.ts',
      'src/shared/lib/cookies.ts',
    ],
    sequentialAsync: [
      'e2e/auth.spec.ts',
      'scripts/{auth-audit.mjs,eslint-rules/use-boundaries-fixture.js}',
      'src/app/mdw/create-sequence.ts',
    ],
    mutableCounters: { 'scripts/auth-audit.mjs': ['counts'] },
    guard: {
      source: '$shared/lib',
      implementation: 'src/shared/lib/guard.ts',
    },
  },
  fsd: {
    rootFiles: ['src/{main.ts,setupTests.ts,vite-env.d.ts}'],
    modules: [
      {
        path: 'src/features/auth',
        role: 'feature-group',
      },
      {
        path: 'src/features/auth/login',
        role: 'features',
      },
      {
        path: 'src/features/auth/login/ui',
        role: 'feature-ui',
      },
      {
        path: 'src/features/auth-v2/session',
        role: 'features',
        routing: 'app/routing/index.ts',
      },
      {
        path: 'src/app/mdw',
        role: 'middleware',
      },
      {
        path: 'src/app/routing',
        role: 'routing',
      },
      {
        path: 'e2e/auth-v2',
        role: 'stand',
        routingRegistry: 'app/routing/routes.ts',
      },
    ],
    stores: [
      {
        path: 'src/store',
        publicApi: 'index.ts',
        bootstrap: 'bootstrap.ts',
        publicConsumers: [
          'src/{app,pages,widgets,features,entities}/**/*.{ts,svelte}',
        ],
        compositionRoots: ['src/app/App.svelte'],
        sharedFactory: {
          file: 'create-store.ts',
          consumers: ['src/store/auth-v2-stand/bootstrap.ts'],
        },
      },
      {
        path: 'src/store/auth-v2-stand',
        publicApi: 'index.ts',
        stateFactory: 'fc/state.ts',
        fcTypes: 'fc/{action,effect,state}.ts',
        bootstrap: 'bootstrap.ts',
        features: ['src/features/auth-v2/session'],
        components: ['e2e/auth-v2/**/*.svelte'],
        middleware: ['src/features/auth-v2/**/*.mdw.ts'],
        reducers: ['src/features/auth-v2/**/domain/fc/reducer.ts'],
        reducerTests: ['src/features/auth-v2/**/domain/fc/reducer.test.ts'],
        compositionRoots: ['e2e/auth-v2/app/bootstrap-auth-stand.ts'],
      },
    ],
  },
});
```

Formatting this proposal increases line count, not the number of declarations.
The implementation report will give the actual Prettier-formatted line count.
Default source is `src/**/*.{ts,svelte}`, Vitest roles are `src/**/*.test.ts` and
`src/setupTests.ts`, Node roles are root configs, e2e TS and scripts JS/MJS/CJS/TS.
These defaults are overridable path arrays. All scopes are relative to
`tsconfigRootDir`. Generated files retain recommended syntax/correctness rules,
but disable typed checks and authored style/maintainability/common rules.

`publicConsumers` preserves the old main-store public API allowance; it is an
explicit compatibility role, not the default for new stores. New stores default
to no consumers. Middleware/reducers/tests and assembly use the existing store
helper. A broad public-consumer role must never override a simultaneously declared
middleware type-only role. Unknown roles/targets create no permission.

## Package responsibilities and ordering

JS/TS frontend layers belong in eslint-config. Svelte recommended checks, parser
adaptation, component-only rules and script/template metrics belong in
eslint-config-svelte. Both retain their old default behavior without profiles.
The existing plugin owns missing equivalent guard checks and import options.

Frontend composes recommended typed TS before selected GOST overrides, configures
project service, applies browser/Node/Vitest scopes, then generated exceptions.
The Svelte factory ensures its final parser layers do not re-enable typed rules
for generated files. All effective differences require a recorded explanation.

The FSD profile registers boundaries exactly once, uses its existing version-7
peer, owns the TypeScript resolver dependency and reads aliases through tsconfig.
More-specific module/store paths take precedence over standard layer globs.
Layer access remains downward through public index files. Feature groups own
nested scenarios; application-facing feature UI is visible to the app only.
Routing composition has explicit roles, not arbitrary import edges. Stand route
registries may import the declared feature-routing public entry. Unknown files
are errors. Shared UI cannot import any root store, including generated UI.
Production imports from stand/e2e remain forbidden, including type imports.
Store policies are composed with `createStoreBoundaryPolicies`, followed by final
shared/production restrictions so late role allowances cannot reopen them.

Dependency version contracts are pinned to the audited baseline for newly owned
`globals` and resolver dependencies. Existing package peers remain documented;
consumers remove direct dependencies used solely to register configs/plugins.

## Guard behavior

Extend the existing rule with opt-in (`checks: 'all'`) function/undefined/Array.isArray cases,
shadowing/undeclared-global safeguards, and optional import source/implementation
routing. Keep existing error/nil checks. Fixes must preserve TypeScript narrowing;
function/array checks and unsafe cases remain diagnostics without fixes in the explicit frontend migration
scope. Do not copy unsafe local fixes or convert finite-number/URL checks.
Guard self-implementation is excluded; sibling shared helpers import it relatively
to avoid barrel cycles. Tests and generated files keep their baseline scope.

## Verification and delivery

Capture before/after effective configuration for all inventory roles plus an
authored rune module. Normalize plugin aliases and generated classifier names,
but do not hide rule severity/option, environment, or parser differences. Test
positive/negative import roles, deep imports, sibling slices, e2e isolation,
Node/test globals, generated syntax, guard fixes and fix idempotence with Prettier.

Build/package the three changed packages, install their tarballs in a disposable
copy of the pinned ASC Admin tree, replace the actual config, remove local guard
implementation/dependencies, and run application checks/tests/build/browser stand.
The library PR includes a reproducible migration config/patch and evidence, with
cross-references to ASC Admin PR #93. Do not modify the other agent's live branch.
A consumer follow-up must pin published versions after this library release;
tarball validation alone does not mean npm or the live app was updated.

The pre-existing production→e2e route-type dependency is separate layout debt,
not a reason to grant a profile exception. Preserve detection and report any
pre-existing disable rather than broadening the policy.

Add minor changesets for new opt-in profiles and plugin behavior, migration docs,
and a PR explaining actual delivered scope and any remaining integration limits.
No merge or publication is authorized by the request to reach a PR.

## Published consumer acceptance — 2026-12-12

The consumer follow-up is delivered through ASC Admin PRs #94/#97. Verified dev
`dbf430358a40d33464e6c862293be3b980dd66d2` uses published config/Svelte-config/plugin
0.6.0 and a 115-line declarative config. The [acceptance report](../../migrations/85-asc-admin/acceptance.md)
reconciles all original criteria and records repeated application gates. The
pre-release migration's 111-line recipe and effective comparison remain historical
evidence; the original config baseline is corrected to 740 physical lines.
No runtime/API or architectural-policy changes are introduced by this checkpoint.
The later base 0.7.0 / Svelte 0.6.1 release is not claimed as installed in this app.
