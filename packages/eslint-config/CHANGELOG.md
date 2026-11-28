# @gost-kit/eslint-config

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
