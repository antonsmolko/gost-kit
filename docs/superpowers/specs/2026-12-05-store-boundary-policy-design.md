# GOST store import policy

Status: approved by owner; implemented on feature/store-boundary-policy.

## Problem and evidence

ASC Admin has a single store supplied to components through useStore and to
middleware through an explicit context argument. Its local boundaries policies
reject legitimate imports. Running ESLint with --no-inline-config reproduced
three boundaries/dependencies errors: two middleware imports of the public
RootStore type and one reducer-test import of the rootState factory.

The local bootstrap allowances also name individual application/stand files.
The published GOST configs currently provide no reusable store dependency policy.

## Approach

Implementation: export createStoreBoundaryPolicies from
@gost-kit/eslint-config and re-export it from @gost-kit/eslint-config-svelte.
It produces policy fragments for the existing boundaries/dependencies rule,
using the supported public selector/policy types of eslint-plugin-boundaries.
It does not replace the consumer's full rule configuration or FSD matrix.

The application supplies selectors describing its store, composition roots,
component consumers, middleware, FC consumers, reducer tests and public
entrypoints. Catalog roles and selectors may use directory/file patterns;
no ASC-specific paths, route names or filenames belong in the library.
The options use the plugin's public entity selectors: store, publicApi,
stateFactory, fcTypes, bootstrap, components, middleware, reducers, reducerTests
and compositionRoots. Only store is required. Omitted roles or entrypoints
produce no external allowance; never-match placeholder selectors are unnecessary.
The role matrix below is the contract.

Alternatives: file-specific project exemptions reproduce the current problem;
a new custom import rule duplicates the dependency resolver and policy engine.
A complete FSD preset would impose unrelated application structure.

## Policy contract

| Importer role                | Permitted store dependencies                                                  |
| ---------------------------- | ----------------------------------------------------------------------------- |
| Business Svelte component    | Public context entrypoint exposing useStore                                   |
| Middleware TypeScript module | Type-only imports through the public store API, including RootStore           |
| FC reducer                   | Existing public root FC type contracts; no runtime store dependency           |
| FC reducer test              | Root state factory entrypoint and public FC types                             |
| Application composition root | Public API, FC entrypoints, root state factory and bootstrap/provider/factory |
| Store implementation         | Its own internal composition modules                                          |

The application composition root is a role, not a hardcoded App.svelte filename.
It may be TypeScript or Svelte. Component-consumer restrictions must not
accidentally reject an application assembly module.

Middleware does not import useStore, bootstrap or a store factory as values.
It receives the same store instance in its context argument. Type-only access
does not authorize runtime store access.

The root-state factory allowance applies to reducer tests and application
composition roots, not production feature modules or arbitrary tests. The test
allowance does not expose provider/bootstrap.

Existing bans on private store imports, shared/UI-Kit access to the application
store, and application imports from e2e remain. Policy selectors must not
turn a narrow role allowance into broad access to the whole store.

The public API remains responsible for the exported names. Dependency policies
check module boundaries and import kind; they do not prove instance identity,
that a function was actually called, or that a factory creates only one store.

## Composition with local policies

ESLint replaces a rule's options when another config sets that rule. Therefore
this API returns fragments to combine in a single policies array, not a later
config that silently overwrites boundaries/dependencies. Settings and unrelated
layer policies remain under application control. Verify matching/precedence
with the actual consumer matrix, including same-element behavior. Appended
role allowances also supersede earlier intentional store denies for those roles.
Review both existing permissions and prohibitions; a stricter application policy
may be appended after the helper as a narrow disallow.

## Separate ASC Admin correction

RootEffect currently imports RouteName from e2e/auth-v2. Do not permit this edge.
Move the route-name contract/composition into application-owned source, with
the test stand consuming it. Keep route names inferred from the source registry
where possible; do not make a shared type module import UI pages, middleware or
store composition just to derive a type. If the registry is stand-specific,
move that composition out of the production store instead. Choose placement
while integrating in ASC Admin; it is not an ESLint exception.

## Verification and delivery

Use real disposable TypeScript/Svelte projects with the exported policy helper
and eslint-plugin-boundaries, not snapshots of generated JSON. Include relative
and aliased imports, import type and inline type specifiers, mixed type/value
imports, consumer versus composition-root behavior, and FC factory imports.
Test rejected private/bootstrap/factory access, factory imports in production,
shared/UI-Kit access and source-to-e2e imports. Preserve unrelated FSD bans.

Document the role mapping and single-rule composition example. Add a minor
changeset for the config packages exposing the new API. Run relevant lint tests
and npm run check. ASC Admin integration/removal of temporary disables follows
publication; source composition correction is tracked separately.

## Verified integration and syntax boundary

The full npm run check passes, including the shared TypeScript/Svelte policy
fixture and the Svelte-package re-export test. Real ASC Admin linting with temporary in-memory policy composition
passes the two middleware modules, reducer.test.ts and stand bootstrap with
inline disables off. Production RootEffect importing e2e RouteName still fails.
No ASC Admin source or config files were changed.

Boundaries 7 classifies declarations with only inline type specifiers as value
imports. Middleware/reducer type-only allowances therefore require canonical
`import type { RootStore }`, as prescribed by the repository conventions.
Mixed type/value declarations remain forbidden for middleware. This limitation
is documented rather than worked around with a second custom classifier.
