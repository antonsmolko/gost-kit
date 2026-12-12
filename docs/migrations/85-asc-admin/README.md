# ASC Admin migration to library ESLint profiles

Issue: [gost-kit #85](https://github.com/antonsmolko/gost-kit/issues/85).
Historical migration baseline: [ASC Admin PR #93](https://github.com/antonsmolko/asc-admin/pull/93),
commit `8fcd1754635623deba5d51ecd0bbdeda8f74f8e3` (now merged).

The historical replacement is [eslint.config.ts](eslint.config.ts). It contains only
project paths, file roles and public entrypoints. Declared nested features remain owned by their group/store;
`public: true` explicitly exposes a standalone custom feature. The library owns recommended
configs, plugins, environments, metrics, generated policy, FSD rules and store
permissions. No second consumer config module contains a rule matrix.

## Published delivery

The profiles are released and adopted in ASC Admin. [PR #94](https://github.com/antonsmolko/asc-admin/pull/94)
removed its local policy; [PR #97](https://github.com/antonsmolko/asc-admin/pull/97)
updated Svelte script-root support. The verified dev snapshot uses config/Svelte
config/plugin 0.6.0. Its complete config is 115 lines of project data and factory
setup. See the [published-consumer acceptance](acceptance.md) for the exact SHA,
criterion reconciliation and current checks.

Do not reapply the historical patch to an already migrated ASC Admin checkout.
For reproducing the original migration against the baseline above:

1. Apply [asc-admin.patch](asc-admin.patch), adapting project data for newer trees.
2. Install the published profiles. The original delivery used base 0.6.0 / Svelte
   0.5.0 / plugin 0.6.0; ASC Admin later adopted Svelte 0.6.0. The newest CRLF
   correction is base 0.7.0 / Svelte 0.6.1; do not confuse its publication with
   the versions installed by the consumer checkpoint.
3. Run `npm install --ignore-scripts` to regenerate the consumer lockfile. The
   historical patch deliberately contains no local tarball overrides.
4. Run `npm run check`, `npm run lint`, `npm run format:check`, `npm test`,
   `npm run build`, and `npx playwright test --config playwright.auth-v2.config.ts`.

Keep `eslint-plugin-boundaries@7.0.0` as its existing peer contract. The profile
registers it; the consumer does not import it. Remove direct dependencies on
`globals`, `typescript-eslint`, `eslint-plugin-svelte` and
`eslint-import-resolver-typescript` that existed solely for local config assembly.
The library owns globals `17.12.0` and resolver `4.4.5` as runtime dependencies.
Node 26 and jiti continue loading `eslint.config.ts` as before.

The consumer boundary test harness reads the public config's parser and generated
FSD fragments, rebasing fixture basePath, boundaries roots and resolver projects. Tests remain in ASC Admin; their helper
contains no policy implementation and imports no upstream config. The local
`prefer-guard.js`, its declaration and its rule tests are removed; the plugin owns
those checks and tests.

## Policy mapping

The [complete inventory](../../superpowers/specs/2026-12-06-eslint-profiles-85-inventory.md)
maps every former local block to a profile responsibility and verification.
The baseline retains its numeric maintainability limits and warn/error levels.

- `frontend` supplies typed JS/TS recommendations, scoped browser/Node/Vitest
  environments, parser project service and authored maintainability checks.
- Svelte adds its recommended/correctness rules and script/template metrics.
- Generated files retain recommended syntax checks and the embedded TypeScript
  parser, with type-aware and authored policies excluded. Generated UI retains
  the old default-allow import policy except root-store and stand isolation.
- `fsd` classifies standard layers plus declared nested feature/routing/stand
  modules. It owns resolver setup, public barrels and deep-alias restrictions.
- Store roles reuse `createStoreBoundaryPolicies`. The main store's explicit
  `publicConsumers` preserves its older public-context scope; the stand store
  retains its narrower component/middleware/FC/test roles. Missing roles or entrypoints grant
  nothing; the config explicitly opts into each public/types/state/bootstrap target. Narrow roles do not inherit broad runtime permissions.
- Stand policy retains `checkUnknownLocals: true`. Source cannot import e2e or
  stand implementation, including imports of types.
- The frontend guard configuration replaces `local/prefer-guard` with the
  existing `gost/prefer-guard`, importing from `$shared/lib` in its former scope.
  Shared helpers import directly from the guard file to avoid barrel cycles.
  Existing common-helper checks outside that scope remain active.

Intentional differences: narrowing-sensitive guard checks remain diagnostics
without unsafe fixes; `typeof function` and `Array.isArray` are reported without fixes because
`Function`/`any[]` differ from `AnyFn`/`unknown[]`. Generated UI receives explicit disabled
`no-restricted-imports`/unknown-file entries rather than their former absence.
These disabled entries do not suppress syntax/correctness checks. FSD classifier
IDs, the package-owned absolute resolver key and generated alias-regex options differ; resolver-backed consumer tests
verify the existing positive and negative policy instead of comparing opaque IDs.
The profile also rejects source imports from e2e outside the declared stand.

The existing source-store route type import from e2e remains separate placement
debt under its pre-existing suppression; no allow edge was added for it.

## Verification

The pre-release validation report is [verification.md](verification.md); the
delivered consumer is verified in [acceptance.md](acceptance.md). The check covers
real ASC Admin files and npm tarballs, not imports of library source. Browser
stand tests run in a real browser with mocked API responses; they are not a live
ASC API/Keycloak integration test.
