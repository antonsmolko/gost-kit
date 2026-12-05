# @gost-kit/eslint-config

## 0.5.0

### Minor Changes

- 544886d: Extend the existing shared Stylistic padding rule to separate adjacent expression statements (including calls and await) and function declarations. Consecutive variable declarations remain grouped. Consumers receive the rule and plugin registration through createConfig/createSvelteConfig and can remove their local spacing block after upgrading.

  This enables new error diagnostics; run ESLint autofix and retain application-owned generated-source exclusions. Svelte function bodies are supported; top-level script enforcement is tracked separately in #82. No new object-field or template formatting policy is introduced.

- 15e4962: Add opt-in createStoreBoundaryPolicies for eslint-plugin-boundaries 7. Applications map their store entrypoints and consumer roles once, permitting public useStore access, type-only RootStore imports in middleware, root state factories in reducer tests, and bootstrap/provider/factory access in composition roots. Append the fragments to the existing dependencies matrix; no architecture rules are enabled automatically.

  Requires the application to install and register the peer eslint-plugin-boundaries@7.0.0. During adoption, map all existing incoming store allowances to roles before appending the helper: its initial deny supersedes earlier store permissions.

  Only the store selector is required; omitted roles or entrypoints grant no external access. Role allowances also override earlier deliberate store denies; append stricter application disallows after the helper when needed.

## 0.4.0

### Minor Changes

- 05d1e97: Require multiline object literals with two or more properties.
  The autofix preserves comments and works with the shared Prettier config.

### Patch Changes

- Updated dependencies [05d1e97]
  - @gost-kit/eslint-plugin@0.5.0

## 0.3.0

### Minor Changes

- 2ef62ee: Add autofixable rules for nullish type aliases and equivalent guard checks.
  Projects using @gost-kit/common can enable both rules with the common option.

### Patch Changes

- Updated dependencies [2ef62ee]
  - @gost-kit/eslint-plugin@0.4.0

## 0.2.1

### Patch Changes

- 12b4d28: Rewrite package descriptions and README quick starts with installation requirements, complete examples and consumer-facing reference. Replace links that cannot resolve from npm package archives.

## 0.2.0

### Minor Changes

- 6c74d68: Expose a composed TypeScript policy for framework adapters without an ESLint
  reflection instance. Cover JSX/TSX with general checks and remove unused direct
  config dependencies. Reject ambiguous combined Content-Type values while
  preserving commas inside quoted parameters.

## 0.1.0

### Minor Changes

- 656024a: Introduce independently versioned framework-independent ESLint and Prettier
  configurations with the selected JS/TS correctness, readability and formatting
  policies. Type-aware rules and strict test-file checks are included.
