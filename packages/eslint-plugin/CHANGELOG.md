# @gost-kit/eslint-plugin

## 0.6.0

### Minor Changes

- 92aaf86: Add opt-in frontend and FSD profiles to the existing config factories. Project options describe source/generated/environment roles, TypeScript projects, semantic exceptions, nested modules and public store entrypoints instead of local rule objects. The packages own globals, resolver setup and plugin registration.

  Extend prefer-guard with opt-in function/undefined checks (`checks: 'all'`), configurable consumer imports and Array.isArray diagnostics. Existing common-only checks remain the default. Function/array checks and potentially narrowing-sensitive comparisons are not automatically rewritten. Existing common-helper imports remain the default outside the configured frontend guard scope.

  Store boundary policies now prevent overlapping component selectors from granting runtime access to middleware/reducers/tests. Explicit type, state-factory and composition permissions are applied afterward. Existing factory behavior otherwise stays unchanged without the new profiles.

  Store target entrypoints require explicit opt-in; omitted public/state/type/bootstrap paths grant no corresponding access. Profile file roles are rooted at tsconfigRootDir, including monorepo invocations. FSD accepts an explicit source tsconfig and reports missing/invalid project configuration instead of silently omitting alias checks.

### Patch Changes

- 081e12d: Correct the internal common helper directory from sharred to shared and update
  ESLint-generated internal guard imports. Public package imports are unchanged.

## 0.5.0

### Minor Changes

- 05d1e97: Require multiline object literals with two or more properties.
  The autofix preserves comments and works with the shared Prettier config.

## 0.4.0

### Minor Changes

- 2ef62ee: Add autofixable rules for nullish type aliases and equivalent guard checks.
  Projects using @gost-kit/common can enable both rules with the common option.

## 0.3.1

### Patch Changes

- a5e85b8: Replace object dispatch calls with `dispatch('namespace/ActionType', payload)`.
  Action data moves to `action.payload`; payloads may have any declared type or be
  absent. Root calls use `root/ActionType`. Dispatch also accepts
  `{ action: 'namespace/ActionType', payload }`, including objects returned by API
  callbacks and held by custom effect handlers. Ordinary calls use the string form.

  Update the single-intent rule examples for the new dispatch syntax. Rule behavior
  is unchanged.

## 0.3.0

### Minor Changes

- b52d1b4: Add the opt-in gost/require-presenter rule for derived bindings and template display computations, resolving TypeScript presenter declarations through aliases and public exports. Register it off in the shared Svelte configuration. Extend typed feature-state selector diagnostics to template const computations without template autofix.

### Patch Changes

- 12b4d28: Rewrite package descriptions and README quick starts with installation requirements, complete examples and consumer-facing reference. Replace links that cannot resolve from npm package archives.

## 0.2.0

### Minor Changes

- 9f59da3: Add the opt-in ready-boolean-condition rule for Svelte if/else-if conditions.
  Accept ready boolean reads and literals, report computations/truthiness, and
  require typed parser services with strictNullChecks for reads. The Svelte config
  registers the rule off; projects select business/UI-Kit scopes explicitly.

## 0.1.0

### Minor Changes

- 11cc6af: Add opt-in no-component-state diagnostics for state and bindable rune creation,
  with binding-aware empty bind:this ref exceptions and no autofix. Keep the
  public Svelte factory policy unchanged; consumers select application and UI-Kit
  scopes with explicit ESLint overrides.

  Reuse value-namespace rune resolution in the existing selector rule so type-only
  names/imports do not hide derived or raw-state diagnostics. Consolidate rune and
  Svelte script matching; document explicit plugin registration for extra JS scopes.

- d6883b7: Add the typed require-feature-state-selector architecture rule for GOST Store
  and explicit local Svelte raw state. Enable it in typed Svelte config scopes,
  with conservative selector autofix and V2/V3 collision-safe names.
- 730b73a: Add opt-in single-intent-dispatch for typed business UI callbacks, using public
  Dispatch declaration/signature provenance. Diagnose multiple dispatches or
  conditional intent selection without autofix. Keep the shared Svelte factory
  default off and allow consumer UI-Kit exclusions through ordinary overrides.

  Include optional calls/accesses that gate Dispatch in conditional-delivery
  diagnostics, without treating unrelated optional data reads as dispatch gates.
  Document the on-prefix and whole-handler syntactic-policy boundaries explicitly.
