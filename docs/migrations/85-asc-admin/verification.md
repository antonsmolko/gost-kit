# Verification for #85

Validated on 2026-12-06 against ASC Admin
`8fcd1754635623deba5d51ecd0bbdeda8f74f8e3`, with Node 26.11.1.
The original live application checkout was not modified. This is the historical
pre-release report; [published consumer acceptance](acceptance.md) records the
merged application snapshot and registry versions. Baseline line count was
corrected from 741 to 740 by reading the pinned Git object.

## Consumer result

The complete config shrank from 740 to **111 lines** after ESLint and Prettier.
It exceeds the approximate 80-line target because it declares two stores, nested
feature/routing/stand modules, and the existing narrow iteration/await exceptions.
All remaining lines are project data and factory setup; there are no consumer
rule objects, plugin registrations, upstream config imports or dependency matrices.

| Check                                                       | Result                                        |
| ----------------------------------------------------------- | --------------------------------------------- |
| `npm run check`                                             | 0 Svelte errors/warnings; pinned API verified |
| `npx tsc --noEmit -p tsconfig.node.json`                    | Passed, including public config declarations  |
| `npm run lint`                                              | 0 errors; 20 maintainability warnings         |
| `npm run format:check`                                      | Passed                                        |
| `npm test`                                                  | 306 tests passed in 28 files                  |
| `npm run build`                                             | Passed                                        |
| `npx playwright test --config playwright.auth-v2.config.ts` | 11 browser scenarios passed                   |

The 306 tests include six new regressions forbidding direct access to private
nested feature entries and the main store from routing/middleware/stand-owned FC.
The browser stand used a newly started Vite server (`reuseExistingServer: false`)
and real Chromium with mocked API responses. No live ASC API/Keycloak result is
claimed.

No application runtime source files changed. The migration changes the config,
package manifest, guard documentation and dependency-test harness/cases; it deletes
three local guard-rule files. The disposable lockfile uses temporary tarball
references and is deliberately excluded from the consumer patch.

## Effective configuration comparison

Captured `ESLint.calculateConfigForFile` for 13 actual files: TS, component,
generated rune module, Node tooling, Vitest, e2e, composition, middleware,
reducer, reducer test, generated UI, generated utility and ESLint config.

All 13 preserve **globals, parser identity/version, embedded parser,
extra extensions and project-service options** exactly. An additional library
fixture parses an authored typed `$state.raw` rune module under the new profile.

Every rule outside the following explicit migration keys retains its effective
severity and options in all captured files:

- `local/prefer-guard` is replaced by the existing `gost/prefer-guard`, with
  consumer import routing and `checks: 'all'` limited to its authored-source scope.
  The default/common-only checks remain unchanged outside that scope.
- `boundaries/dependencies` is generated from structural data. Existing layer,
  nested feature, store and stand restrictions are covered by resolver-backed
  library tests and the consumer's boundary tests. Stand checks retain
  `checkUnknownLocals: true`. Unregistered e2e targets are also forbidden.
- `no-restricted-imports` derives public alias entries from tsconfig and module
  ownership. Layer aliases and source-root aliases are covered. Source aliases
  inside a slice still use its public barrel; relative implementation imports
  remain local. Generated UI retains the old exemption.
- Generated UI now has explicit disabled `boundaries/no-unknown-files` and
  `no-restricted-imports` entries where the baseline had no such entries. Its
  store prohibition and recommended correctness checks remain active.

The generated classifier IDs and resolver key are intentionally different. The
resolver key is the absolute CJS entry resolved from the config package, so
strict/nested installations do not select a consumer's resolver version.

The machine-readable counts, changed keys and artifact SHA-256 values are in
[effective-config-summary.json](effective-config-summary.json). Full JSON captures
can be reproduced with:

```sh
node capture-config.ts /absolute/path/to/asc-admin /tmp/effective.json
```

Run [capture-config.ts](capture-config.ts) once on the pinned original dependency
installation and once after migration; compare parser/globals/options and the
explicit keys above. No source payloads or environment secrets are captured.

## Library checks and package artifacts

`npm run check` passed: build, tooling checks/tests, ESLint, formatting,
package TypeScript checks, all workspace tests and the functional-core example.
After the independent review fixes, workspace counts were common 354,
eslint-config 177, eslint-config-svelte 63, eslint-plugin 439, prettier-config 3,
svelte 11; the functional-core example passed 42 tests. The profile fixtures include authored typed runes, custom source roots and
explicitly public custom features.

All three changed packages were built and packed, then installed in the actual
consumer copy through its public package imports. The config/plugin tarballs were
selected with temporary npm file overrides so their transitive imports could not
silently resolve to the previous registry builds. None contains source, tests or
test-only helpers. Public exports/declarations resolve in the consumer's Node
TypeScript project, and the profile-owned resolver is selected by absolute path.

These **local pre-release tarballs retained the then-current manifest versions**
(0.5.0/0.4.0/0.5.0); they were not claims about registry contents at those
versions. Their associated minor changesets were consumed by
[release #89](https://github.com/antonsmolko/gost-kit/pull/89). Publication and
consumer adoption have since completed; [acceptance.md](acceptance.md) records
the delivered app pins and the separately published later CRLF release.

## Review corrections

The independent review's seven important findings and one compatibility finding
were fixed with regression tests:

- Function and array predicates are reported without fixes that would change
  `Function`/`any[]` narrowing into `AnyFn`/`unknown[]`.
- Frontend diagnostics remain visible when markup/untyped scripts cannot receive
  a safe import. The common-only mode retains its previous scope.
- Declared nested feature scopes do not become public top-level features.
- Legacy main-store consumers exclude routing/middleware and another store's
  owned scopes; narrow type/test/composition roles keep their precedence.
- Svelte correctness follows configured source roots, including generated files.
- Root/baseUrl aliases cannot bypass public-entry checks inside a slice.
- The package owns resolver selection rather than relying on consumer hoisting.
- Extended checks require frontend/all mode; existing common-only callers and
  excluded test scopes retain their previous checks.

## PR #88 review follow-up

Store target entrypoints are now explicit opt-ins, with tests for omitted public,
state, type and bootstrap targets. The migration therefore adds six explicit
entrypoint declarations. All profile layers use the project-root basePath; the
consumer test harness rebases it alongside boundaries/resolver settings.
The guard implementation has one final off-layer, cancelling the inherited
common rule as well as frontend checks without a duplicate ignore.

FSD accepts `fsd.tsconfig` and fails descriptively on missing/malformed configs
or a solution root without a selected source project. Alias-free valid projects
retain relative public-entry enforcement. The public framework-adapter seam is
documented and tested directly, and the design explicitly reconciles #85's
expanded opt-in scope with #80's earlier non-goal.

Two proposed changes were not applied: the existing nested `files` array already
intersects generated paths with UI paths, confirmed for an unrelated generated
schema and handwritten UI. A TS-only authored `source` deliberately does not
select Svelte-specific metrics; it still retains base Svelte correctness checks.
Appending a global Svelte glob would expand the explicitly configured scope.
Both cases have regression coverage.
