# Issue #85: ASC Admin ESLint baseline and migration inventory

Status: implementation and published consumer adoption delivered;
[acceptance](../../migrations/85-asc-admin/acceptance.md) reconciles the criteria.
The [pre-release report](../../migrations/85-asc-admin/verification.md) preserves
the original audit and comparisons.

## Source of truth

- Library issue: <https://github.com/antonsmolko/gost-kit/issues/85>.
- Consumer: <https://github.com/antonsmolko/asc-admin/pull/93>.
- Audited consumer commit: `8fcd1754635623deba5d51ecd0bbdeda8f74f8e3`.
- Library base: `dc2251c5d54428d006fe1dfe13fccf97af3bd002`.
- Consumer `eslint.config.ts`: 740 lines, including final newline.
- Audit used an isolated Git archive of the consumer commit and its actual
  lockfile-installed packages. The live consumer worktree was not modified.

The earlier #79 extraction inventory is historical. Its decision to leave
project policy local is superseded by #85. No remaining block is considered out
of scope merely because it contains project paths.

Installed baseline versions:

| Package                           | Version |
| --------------------------------- | ------- |
| eslint                            | 10.16.0 |
| typescript                        | 5.9.3   |
| typescript-eslint                 | 8.72.1  |
| eslint-plugin-svelte              | 3.24.0  |
| svelte-eslint-parser              | 1.10.1  |
| eslint-plugin-boundaries          | 7.0.0   |
| eslint-import-resolver-typescript | 4.4.5   |
| globals                           | 17.12.0 |
| @gost-kit/eslint-config           | 0.5.0   |
| @gost-kit/eslint-config-svelte    | 0.4.0   |
| @gost-kit/eslint-plugin           | 0.5.0   |

## Effective configurations captured

`ESLint.calculateConfigForFile` was evaluated against these real paths. Captures
include rule severity/options, globals, parser identity, project service,
embedded parser, extra extensions, plugins, and settings. Counts below include
disabled rules; they are evidence of the capture, not counts of active checks.

| Role              | Consumer path                                                                       | Rules | Globals |
| ----------------- | ----------------------------------------------------------------------------------- | ----- | ------- |
| TypeScript        | `src/shared/lib/cookies.ts`                                                         | 557   | 1204    |
| Svelte component  | `src/app/App.svelte`                                                                | 570   | 1204    |
| Rune module       | `src/shared/lib/is-mobile.svelte.ts`                                                | 166   | 1204    |
| Node tooling      | `scripts/auth-audit.mjs`                                                            | 573   | 81      |
| Vitest            | `src/features/auth-v2/session/domain/fc/reducer.test.ts`                            | 556   | 1221    |
| E2E               | `e2e/auth.spec.ts`                                                                  | 543   | 81      |
| Composition       | `e2e/auth-v2/app/bootstrap-auth-stand.ts`                                           | 547   | 1214    |
| Middleware        | `src/features/auth-v2/session/app/routing/middlewares/auth-guard/auth-guard.mdw.ts` | 557   | 1204    |
| Reducer           | `src/features/auth-v2/session/domain/fc/reducer.ts`                                 | 557   | 1204    |
| Reducer test      | `src/features/auth-v2/session/domain/fc/reducer.test.ts`                            | 556   | 1221    |
| Generated UI      | `src/shared/ui/button/button.svelte`                                                | 145   | 1204    |
| Generated utility | `src/shared/lib/utils.ts`                                                           | 166   | 1204    |
| ESLint config     | `eslint.config.ts`                                                                  | 543   | 81      |

The rune module is generated under the existing consumer policy. Add an authored
rune fixture as well; this path alone cannot establish authored-rune coverage.
The stand composition file intentionally has merged browser/Node globals in the
baseline. Any change to that overlap must be reported, not silently normalized.

## Migration coverage

Destinations describe responsibilities, not an approved API signature. Every row
requires a corresponding implementation test and consumer comparison before the
task can be considered complete.

| Existing block or mechanism                     | Package responsibility                                       | Consumer data that remains                                   | Required evidence                                     |
| ----------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------------------- |
| Top-level ignores                               | Profile ignore handling                                      | Additional ignored paths, including generated schema         | Ignored-file checks                                   |
| `recommendedTypeChecked`                        | JS/TS frontend correctness                                   | TypeScript project paths                                     | TS and JS effective configs                           |
| Svelte `flat/recommended`                       | Svelte frontend correctness                                  | Svelte support selected by factory                           | Component/rune effective configs                      |
| Mapping exclusions over `gostConfig`            | Generated-source policy                                      | Generated paths                                              | Syntax remains checked; author-only rules excluded    |
| `project/default-export-entrypoints`            | Public-entrypoint handling                                   | Allowed default-export paths                                 | Allowed entries and forbidden ordinary source export  |
| `project/iteration`                             | Iteration exceptions                                         | Paths allowed to use `for…of`                                | Narrow positive/negative fixtures                     |
| `project/sequential-async`                      | Sequential-await exceptions                                  | Paths with intentional sequential operations                 | `no-await-in-loop` outside/inside role                |
| `project/auth-audit-counters`                   | Counter-mutation exception                                   | Audit script and mutable binding name `counts`               | Only that binding in that file is exempt              |
| `correctness/type-aware-typescript`             | Project-service setup and TS correctness                     | Default project and allowed out-of-project paths             | Config loading, typed checks, multiple tsconfigs      |
| `overrides/javascript-without-type-information` | Untyped JS support                                           | Tooling paths                                                | JS/MJS/CJS lint without parser-service failure        |
| `overrides/browser`                             | Browser globals and Node-global restrictions                 | Browser source and additional browser entries                | `window` allowed, `process` forbidden                 |
| `overrides/browser-application`                 | Test-global restrictions in application code                 | Source/test roles                                            | `expect` rejected outside tests                       |
| `overrides/vitest`                              | Vitest environment                                           | Test and setup paths                                         | Vitest globals enabled only in that role              |
| `overrides/node`                                | Node tooling environment                                     | Node config/script/e2e paths                                 | Node globals and precedence                           |
| `overrides/svelte-typescript`                   | Svelte parser and embedded TS parser                         | None beyond factory/project setup                            | `.svelte` and `.svelte.ts` parsing                    |
| `overrides/generated-without-type-information`  | Generated-source policy                                      | Generated paths                                              | No type-aware checks requiring a generated TS project |
| `architecture/feature-sliced-design`            | Opt-in FSD classification, dependency matrix, public imports | Layers, nested modules, public entrypoints, root files       | Cross-slice/deep-import/unknown-file fixtures         |
| `architecture/auth-v2-stand`                    | Application/stand composition                                | Stand root, assembly, routes and feature-routing entrypoint  | Stand composition allowed; source→e2e forbidden       |
| `architecture/shared-ui-store`                  | Shared UI isolation                                          | Shared UI location                                           | Generated and authored shared UI cannot import store  |
| `standStorePolicies` and local selector helper  | Reuse `createStoreBoundaryPolicies`                          | Store location, public/types/state/bootstrap files and roles | Component/middleware/reducer/test/assembly role tests |
| `readability/prefer-guard`                      | Extend existing `gost/prefer-guard`, remove local rule       | Guard import module, implementation path, source scope       | Matching diagnostics, safe/idempotent fixes           |
| `maintainability/project-source`                | Frontend maintainability                                     | Authored/generated source roles                              | Exact thresholds and severities                       |
| `correctness/svelte`                            | Svelte correctness additions                                 | Component source scope                                       | `no-target-blank` and `prefer-const`                  |
| `maintainability/svelte-project-source`         | Svelte maintainability                                       | Authored component scope                                     | Script 200/template 250, skip blank lines/comments    |
| Direct plugin/config imports                    | Package-owned registration and dependency contracts          | One public factory import                                    | Tarball consumer with no duplicate registration       |
| Local guard JS/tests/declaration and docs       | Plugin source/tests; consumer documentation migration        | Public usage documentation                                   | No local policy implementation remains                |

Maintainability values are fixed by the issue: complexity warn/10, depth warn/4,
function lines warn/80, parameters warn/4, expression-style functions error,
console error except warn/error, implicit coercion error, TODO/FIXME warning, and
template preference error. Adjacent declarations remain grouped without forced
blank lines. No additional stylistic policy is inferred from this task.

## Guard compatibility findings

The local rule and published rule are not interchangeable today:

- Local checks include `Array.isArray`, `typeof function`, and `typeof undefined`;
  these cases are missing from the published rule.
- Both cover null/undefined/boolean equality and string/boolean `typeof` checks.
- The published rule additionally covers `instanceof Error` and paired
  null/undefined checks. These existing checks must not disappear during migration.
- Local fixes import from `$shared/lib`, or relatively from the implementation
  inside that module to avoid a barrel cycle. Published fixes currently import
  from common, with a special common-package root option.
- The published rule deliberately avoids fixes that lose TypeScript narrowing.
  Do not remove those safeguards to imitate broader local fixes. The design must
  distinguish preserving a diagnostic from offering a safe fix.
- Shadowed identifiers and undeclared globals require regression fixtures.
- `typeof number` is not equivalent to `guard.number` (finite numbers only).
  URL checks also have distinct semantics. They are not automatic replacements.

Missing equivalent checks belong in the existing rule, with options for import
routing. No second local or package rule should implement the same policy.

## Architecture findings to preserve explicitly

- More specific stand-store, feature, routing, and UI classifications precede
  broad layer classifications. Nested ownership must not create additional
  permissions through an inherited broad classification.
- Public index paths are enforced for aliases and relative imports; the latter
  cannot rely on `no-restricted-imports` alias patterns alone.
- The legacy main store and stand store currently have different public-access
  scopes. The final design must spell out their role declarations rather than
  treating both as one store or broadening the stand policy to match the old one.
- The stand bootstrap may use the main store's shared factory. That is a
  composition relationship, not general access for features or middleware.
- Keep both directions of last-match coverage: store policies can override
  earlier matrix clauses, and later application restrictions can remain stricter.
- `RootEffect` currently imports a route type from e2e under an existing disable.
  This is source-layout debt. The profile must still reject production→e2e;
  migration must not turn that disable into an allow policy.

## Delivery scope

The agreed profile approach is implemented. The pre-release migration report
preserves the original packed-package comparison and intentional policy deltas.
Published adoption is delivered through ASC Admin PRs #94/#97; the
[acceptance report](../../migrations/85-asc-admin/acceptance.md) records the current
verified dev SHA, registry pins and repeated application gates. The migration
patch is retained as a historical reproduction, not a pending app change.

For a future baseline reproduction, pin the chosen consumer SHA and report
application gates separately from browser scenarios with mocked HTTP. The
original library PR did not itself publish packages or update the live app;
subsequent release and consumer delivery are now linked in the acceptance report.
New publication or application upgrades remain separate owner-approved work.
