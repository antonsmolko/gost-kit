# @gost-kit/eslint-config-svelte

## 0.6.2

### Patch Changes

- 3dc8ede: Allow the app layer to import the router's public index and explicitly declared feature routing entries.
- Updated dependencies [3dc8ede]
  - @gost-kit/eslint-config@0.8.0

## 0.6.1

### Patch Changes

- 1c42954: Preserve CRLF in TypeScript and JavaScript statement-padding autofixes, including insertion and removal of blank lines in function bodies. Svelte now consumes the same base wrapper instead of keeping a separate normalization copy. Only generated edits are normalized; existing source, comments and template literals stay intact. Rule options, metadata and rules-only overrides remain unchanged.

  When composing an upstream Stylistic preset, append only its `rules` (for example, `{ rules: stylistic.configs.recommended.rules }`). The base config now owns a wrapped plugin, so registering the original plugin again under `@stylistic` causes a duplicate-plugin error.

  The line-ending wrapper applies only to `padding-line-between-statements`. Its CRLF detection includes CRLF inside literals; mixed source is preserved, and CR-only files and other Stylistic rules are outside this correction. The config-owned plugin exposes no upstream presets; import upstream preset `rules` separately.

- Updated dependencies [1c42954]
  - @gost-kit/eslint-config@0.7.0

## 0.6.0

### Minor Changes

- 7e714f0: Apply the shared statement-padding rule at the top level of Svelte instance and module scripts, including JavaScript scripts. Adjacent variable declarations remain grouped. Run ESLint with `--fix` to add missing blank lines. Existing rule options, severity, suppression comments and generated-source exclusions remain effective.

  Preserve CRLF line endings in Svelte statement-padding autofixes, including existing function-body fixes and removal of blank lines with `blankLine: 'never'`.

## 0.5.0

### Minor Changes

- 92aaf86: Add opt-in frontend and FSD profiles to the existing config factories. Project options describe source/generated/environment roles, TypeScript projects, semantic exceptions, nested modules and public store entrypoints instead of local rule objects. The packages own globals, resolver setup and plugin registration.

  Extend prefer-guard with opt-in function/undefined checks (`checks: 'all'`), configurable consumer imports and Array.isArray diagnostics. Existing common-only checks remain the default. Function/array checks and potentially narrowing-sensitive comparisons are not automatically rewritten. Existing common-helper imports remain the default outside the configured frontend guard scope.

  Store boundary policies now prevent overlapping component selectors from granting runtime access to middleware/reducers/tests. Explicit type, state-factory and composition permissions are applied afterward. Existing factory behavior otherwise stays unchanged without the new profiles.

  Store target entrypoints require explicit opt-in; omitted public/state/type/bootstrap paths grant no corresponding access. Profile file roles are rooted at tsconfigRootDir, including monorepo invocations. FSD accepts an explicit source tsconfig and reports missing/invalid project configuration instead of silently omitting alias checks.

### Patch Changes

- Updated dependencies [92aaf86]
  - @gost-kit/eslint-config@0.6.0

## 0.4.0

### Minor Changes

- 544886d: Extend the existing shared Stylistic padding rule to separate adjacent expression statements (including calls and await) and function declarations. Consecutive variable declarations remain grouped. Consumers receive the rule and plugin registration through createConfig/createSvelteConfig and can remove their local spacing block after upgrading.

  This enables new error diagnostics; run ESLint autofix and retain application-owned generated-source exclusions. Svelte function bodies are supported; top-level script enforcement is tracked separately in #82. No new object-field or template formatting policy is introduced.

- 15e4962: Add opt-in createStoreBoundaryPolicies for eslint-plugin-boundaries 7. Applications map their store entrypoints and consumer roles once, permitting public useStore access, type-only RootStore imports in middleware, root state factories in reducer tests, and bootstrap/provider/factory access in composition roots. Append the fragments to the existing dependencies matrix; no architecture rules are enabled automatically.

  Requires the application to install and register the peer eslint-plugin-boundaries@7.0.0. During adoption, map all existing incoming store allowances to roles before appending the helper: its initial deny supersedes earlier store permissions.

  Only the store selector is required; omitted roles or entrypoints grant no external access. Role allowances also override earlier deliberate store denies; append stricter application disallows after the helper when needed.

### Patch Changes

- Updated dependencies [544886d]
- Updated dependencies [15e4962]
  - @gost-kit/eslint-config@0.5.0

## 0.3.1

### Patch Changes

- Updated dependencies [05d1e97]
  - @gost-kit/eslint-config@0.4.0

## 0.3.0

### Minor Changes

- 2ef62ee: Add autofixable rules for nullish type aliases and equivalent guard checks.
  Projects using @gost-kit/common can enable both rules with the common option.

### Patch Changes

- Updated dependencies [2ef62ee]
  - @gost-kit/eslint-config@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [a5e85b8]
  - @gost-kit/eslint-plugin@0.3.1

## 0.2.2

### Patch Changes

- 12b4d28: Rewrite package descriptions and README quick starts with installation requirements, complete examples and consumer-facing reference. Replace links that cannot resolve from npm package archives.
- b52d1b4: Add the opt-in gost/require-presenter rule for derived bindings and template display computations, resolving TypeScript presenter declarations through aliases and public exports. Register it off in the shared Svelte configuration. Extend typed feature-state selector diagnostics to template const computations without template autofix.
- Updated dependencies [12b4d28]
- Updated dependencies [b52d1b4]
  - @gost-kit/eslint-config@0.2.1
  - @gost-kit/eslint-plugin@0.3.0

## 0.2.1

### Patch Changes

- 9f59da3: Add the opt-in ready-boolean-condition rule for Svelte if/else-if conditions.
  Accept ready boolean reads and literals, report computations/truthiness, and
  require typed parser services with strictNullChecks for reads. The Svelte config
  registers the rule off; projects select business/UI-Kit scopes explicitly.
- Updated dependencies [9f59da3]
  - @gost-kit/eslint-plugin@0.2.0

## 0.2.0

### Minor Changes

- d6883b7: Add the typed require-feature-state-selector architecture rule for GOST Store
  and explicit local Svelte raw state. Enable it in typed Svelte config scopes,
  with conservative selector autofix and V2/V3 collision-safe names.

### Patch Changes

- 11cc6af: Add opt-in no-component-state diagnostics for state and bindable rune creation,
  with binding-aware empty bind:this ref exceptions and no autofix. Keep the
  public Svelte factory policy unchanged; consumers select application and UI-Kit
  scopes with explicit ESLint overrides.

  Reuse value-namespace rune resolution in the existing selector rule so type-only
  names/imports do not hide derived or raw-state diagnostics. Consolidate rune and
  Svelte script matching; document explicit plugin registration for extra JS scopes.

- 6c74d68: Expose a composed TypeScript policy for framework adapters without an ESLint
  reflection instance. Cover JSX/TSX with general checks and remove unused direct
  config dependencies. Reject ambiguous combined Content-Type values while
  preserving commas inside quoted parameters.
- 730b73a: Add opt-in single-intent-dispatch for typed business UI callbacks, using public
  Dispatch declaration/signature provenance. Diagnose multiple dispatches or
  conditional intent selection without autofix. Keep the shared Svelte factory
  default off and allow consumer UI-Kit exclusions through ordinary overrides.

  Include optional calls/accesses that gate Dispatch in conditional-delivery
  diagnostics, without treating unrelated optional data reads as dispatch gates.
  Document the on-prefix and whole-handler syntactic-policy boundaries explicitly.

- Updated dependencies [11cc6af]
- Updated dependencies [d6883b7]
- Updated dependencies [6c74d68]
- Updated dependencies [730b73a]
  - @gost-kit/eslint-plugin@0.1.0
  - @gost-kit/eslint-config@0.2.0

## 0.1.0

### Minor Changes

- 11af11e: Introduce an independently versioned Svelte 5 ESLint configuration with the
  shared JavaScript/TypeScript baseline and explicit component/rune policies.

### Patch Changes

- Updated dependencies [656024a]
  - @gost-kit/eslint-config@0.1.0
