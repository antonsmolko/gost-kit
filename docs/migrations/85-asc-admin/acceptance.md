# Published consumer acceptance for #85

Verified on 2026-12-12. This records the delivered migration, not another
implementation of the ESLint policy.

## Delivery and verified snapshot

- Library profiles: [gost-kit PR #88](https://github.com/antonsmolko/gost-kit/pull/88),
  published through [release #89](https://github.com/antonsmolko/gost-kit/pull/89).
- Actual ASC Admin adoption: [PR #94](https://github.com/antonsmolko/asc-admin/pull/94),
  merged into `dev` as `cffadc5f5c35d44daf0046db5fefa32438f3f669`.
- Svelte script-root update: [PR #97](https://github.com/antonsmolko/asc-admin/pull/97),
  merged into `dev` as `dbf430358a40d33464e6c862293be3b980dd66d2`.
- The current `dev` snapshot checked for this report is **dbf430358a40d33464e6c862293be3b980dd66d2**.
  It matches PR #97's tree. [Its verify/e2e CI passed](https://github.com/antonsmolko/asc-admin/actions/runs/47700776347).

The app manifest directly pins `eslint-config-svelte@0.6.0`. Its lockfile
resolves `eslint-config@0.6.0` and `eslint-plugin@0.6.0` transitively through
exact package dependency pins: Svelte config → base config → plugin. The installed
registry versions match this chain; there are no workspace links or local
file/tarball overrides.
`eslint-plugin-boundaries@7.0.0` remains the peer supplied by the consumer.

The later [CRLF release #95](https://github.com/antonsmolko/gost-kit/pull/95)
publishes base `0.7.0` / Svelte `0.6.1`. Those versions are available but are
**not installed in the verified ASC Admin dev snapshot**. This report does not
claim an application dependency upgrade. The profile migration required by #85
was already delivered on the versions above.

## Criterion reconciliation

The complete block-by-block migration remains in the
[inventory](../../superpowers/specs/2026-12-06-eslint-profiles-85-inventory.md)
and the [pre-release effective comparison](verification.md).

| Requirement                                  | Delivered consumer evidence                                                                                                                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Short declarative config                     | [Actual config](https://github.com/antonsmolko/asc-admin/blob/dbf430358a40d33464e6c862293be3b980dd66d2/eslint.config.ts): one public factory, `frontend`/`fsd`, paths/roles/entrypoints; no rules, plugins or dependency matrix |
| All local policy transferred                 | No direct upstream config imports; policy-only globals/parser/Svelte-plugin/resolver dependencies and local prefer-guard implementation removed                                                                                 |
| JS/TS/Svelte correctness and maintainability | Published profiles supply the rules; current effective configs retain complexity warn/10 and max-params warn/4; check/lint pass                                                                                                 |
| Environments, parser and generated scopes    | Captured 13 actual file roles; browser rejects Node/test globals, test role allows expect; generated UI keeps typed checks disabled; public config types pass Node TypeScript                                                   |
| FSD/store permissions                        | Existing resolver-backed auth/store boundary tests pass: public entrypoints, sibling/deep import restrictions, middleware type-only access, reducer-test state factory and composition roles                                    |
| Production/stand isolation                   | Two additional disposable probes reject both runtime and type imports from production into the stand; the existing e2e RouteName suppression remains explicit debt, not a new allow policy                                      |
| Guard replacement                            | Published rule fixes string checks through the project guard and is stable on the next pass; no local guard plugin/tests/declaration remain                                                                                     |
| Public package supply                        | Installed registry packages inspected: exports/declarations resolve; no source, tests or test-only helpers; no library source imports or local overrides                                                                        |
| Actual application gates                     | Commands and results below, including real-browser auth-v2 scenarios with mocked HTTP                                                                                                                                           |
| Release and adoption                         | Library release and merged consumer PRs linked above; no publication or consumer migration remains pending for the original profile delivery                                                                                    |

### Configuration size

Physical text lines, including the final newline: **740 → 115**. The earlier
inventory/summary's 741 baseline was an off-by-one count and is corrected. The
pre-release replacement remains 111 lines; the delivered app has four additional
Node-loader/reference lines. It still exceeds the approximate 80-line target for
the already accepted reason: two stores, nested feature/routing/stand ownership
and narrow iteration/await exceptions are explicit project data. No policy is
hidden in another consumer config module.

The remaining `scripts/eslint-rules/` files are two boundary-test files and their
fixture helper. The helper loads/rebases the package-owned policy for fixtures;
it does not implement that policy.

## Local verification of the delivered dev tree

Checks ran on an isolated Git archive of the verified dev SHA, using the existing
lockfile-installed registry dependencies. The live application worktrees, their
source/dependency pins and unrelated files were not changed.

| Command                                                             | Result                                                            |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `npm run check`                                                     | Pinned API verified; Svelte 0 errors / 0 warnings                 |
| `tsc --noEmit -p tsconfig.node.json`                                | Passed                                                            |
| `npm run lint`                                                      | 0 errors; 20 existing maintainability warnings                    |
| `npm run format:check`                                              | Passed                                                            |
| `npm test`                                                          | 321 tests passed in 30 files, including auth/store boundary tests |
| `npm run build`                                                     | Passed                                                            |
| `playwright test --config playwright.auth-v2.config.ts --workers=1` | 12 passed                                                         |
| `capture-config.ts`                                                 | 13 effective configurations captured                              |

After the unchanged-tree gates, separate throwaway probes checked production
runtime/type imports into e2e, globals, guard fix/idempotence, selected thresholds
and generated policy. They add no source or local policy to the application.
The auth-v2 browser run started its own Vite server with `reuseExistingServer: false`.
HTTP was mocked by the existing tests. No local live ASC API/Keycloak verification
is claimed. No new suppressions, warning downgrades or policy exceptions were added.

## Acceptance boundary

The evidence completes the original #85 requirement to adopt the published
profiles in the real consumer. Closing #85 does not upgrade ASC Admin to every
subsequent config release, remove the existing demo route-type suppression, move
routing/middleware into gost-kit, or complete live auth integration. Those are
separate work. The original issue criteria and release-approval rules are retained.
