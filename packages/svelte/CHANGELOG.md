# @gost-kit/svelte

## 0.5.0

### Minor Changes

- 548f822: Store reset now aborts page effects by default and blocks their late dispatches. Use lifetime `session` for work that survives page changes and `app` for work that lasts until store.destroy(). Add ResetAction, DestroyAction and matching effects. Custom store implementations must provide destroy and forward the effect context.

  Remove caller-provided `signal` from API effects. The store supplies the signal at execution time. Direct `api.request` calls still accept `signal`.

  Use `effectPipeline(signal).step(...).run()` in custom effects to skip remaining steps when the lifetime ends.

- afd22a9: Expose retryAt on HTTP 429 failures with a usable Retry-After header. Pass a per-store createRetryManager() to the API or application effector to track the deadline for each operation. Use provideRetry and useRetry in Svelte for a reactive countdown. Requests are never retried automatically.

  Add `guard.stringDigits` for nonempty ASCII digit strings of any length.

### Patch Changes

- Updated dependencies [548f822]
- Updated dependencies [afd22a9]
  - @gost-kit/common@0.17.0

## 0.4.3

### Patch Changes

- e70e878: Add createErrorAlertEffect, createSuccessAlertEffect, createWarningAlertEffect and createInfoAlertEffect to @gost-kit/common. Each takes a message and returns a ShowAlertEffect for the existing app effector.
- 6610ce9: Use createAlertAdapter to show identical alerts only once until dismissal. Existing showAlert handlers keep their current behavior.
- Updated dependencies [e70e878]
- Updated dependencies [6610ce9]
  - @gost-kit/common@0.16.0

## 0.4.2

### Patch Changes

- d3ff64e: Register `AppAction<RouteName>` and `appReducer` under `app` to dispatch
  `app/NavigateAction` from UI components. Navigation uses the existing
  `NavigateEffect` adapter and requires no additional state.
- Updated dependencies [d3ff64e]
  - @gost-kit/common@0.15.0

## 0.4.1

### Patch Changes

- dca12e3: Separate forced persistence writes from scope exclusions. Direct callers of
  `createPersistence` should replace `save(before, after, excluded)` with
  `save(before, after, { force: true, excluded })` to preserve reset behavior.
  The Svelte store handles this automatically. Dispatch still skips unchanged
  selected values, so pending reads can restore them.
- 58880fd: Keep individual fields during reset with typed paths such as
  `store.reset({ excluded: ['auth', 'orders.filters.city'] })`.
  Other fields reset to their factory values. Persistence still writes only
  the fields configured for each scope.

  Import `GeneratePaths<TState>` from `@gost-kit/common` to reuse typed
  dot paths in application code.

- 17cd13d: Select a whole JSON object alongside individual fields with
  `fields: ['filters', 'pagination.page']`. Restoration replaces the entire
  selected object. Bump the scope version if existing records are incompatible.

  Use `guard.jsonPrimitive` to check and narrow values to `JSONPrimitive`.

- 2a80f04: Add ShowAlertEffect to AppEffect. Pass showAlert to createAppEffector to display notifications through the application's UI. Applications without an adapter ignore this effect.
- Updated dependencies [8cdf2d3]
- Updated dependencies [dca12e3]
- Updated dependencies [58880fd]
- Updated dependencies [17cd13d]
- Updated dependencies [2a80f04]
  - @gost-kit/common@0.14.0

## 0.4.0

### Minor Changes

- 667bdd5: Persist selected store fields with explicit per-scope versions, asynchronous restoration and ordered writes. Use the local storage or cookie adapter, or supply a custom storage implementation.

  Use `throwTypeError` to preserve the error type, formatted message and cause chain when reporting invalid input.

### Patch Changes

- Updated dependencies [667bdd5]
  - @gost-kit/common@0.13.0

## 0.3.8

### Patch Changes

- Updated dependencies [855f7e9]
  - @gost-kit/common@0.12.0

## 0.3.7

### Patch Changes

- Updated dependencies [1363440]
  - @gost-kit/common@0.11.0

## 0.3.6

### Patch Changes

- Updated dependencies [dd6bcae]
  - @gost-kit/common@0.10.0

## 0.3.5

### Patch Changes

- Updated dependencies [081e12d]
- Updated dependencies [081e12d]
  - @gost-kit/common@0.9.0

## 0.3.4

### Patch Changes

- Updated dependencies [40832f1]
  - @gost-kit/common@0.8.0

## 0.3.3

### Patch Changes

- Updated dependencies [98d6561]
- Updated dependencies [98d6561]
- Updated dependencies [98d6561]
  - @gost-kit/common@0.7.0

## 0.3.2

### Patch Changes

- 3aedfc1: Document when `createStore` reads its configuration and how replacing config fields affects existing and future stores.
- Updated dependencies [440cdfd]
- Updated dependencies [efcb0d9]
- Updated dependencies [440cdfd]
- Updated dependencies [894645f]
  - @gost-kit/common@0.6.0

## 0.3.1

### Patch Changes

- Updated dependencies [f83c627]
- Updated dependencies [bd911ad]
- Updated dependencies [a41f98e]
  - @gost-kit/common@0.5.0

## 0.3.0

### Minor Changes

- a5e85b8: Replace object dispatch calls with `dispatch('namespace/ActionType', payload)`.
  Action data moves to `action.payload`; payloads may have any declared type or be
  absent. Root calls use `root/ActionType`. Dispatch also accepts
  `{ action: 'namespace/ActionType', payload }`, including objects returned by API
  callbacks and held by custom effect handlers. Ordinary calls use the string form.

  Update the single-intent rule examples for the new dispatch syntax. Rule behavior
  is unchanged.

### Patch Changes

- Updated dependencies [a5e85b8]
  - @gost-kit/common@0.4.0

## 0.2.1

### Patch Changes

- 12b4d28: Rewrite package descriptions and README quick starts with installation requirements, complete examples and consumer-facing reference. Replace links that cannot resolve from npm package archives.
- Updated dependencies [12b4d28]
  - @gost-kit/common@0.3.1

## 0.2.0

### Minor Changes

- e89218e: Add synchronous store.reset({ excluded }) with fresh scope state factories.

  Breaking change for the current 0.x API: StoreConfig.initState now requires a
  zero-argument factory, and Store gained a required reset member. Existing
  implementers of Store (test doubles, wrappers) must add reset; adapters can use
  common's framework-independent createReset. Replace initState: initialState()
  with initState: initialState.
  Excluded root scopes retain current references; all other scopes use fresh defaults
  in a single state update. Reset does not cancel running effects or suppress late responses.

  Reset failures are reported through the store's onError as ResetError with
  kind: 'reset' and no action. StoreError now includes this variant; handlers
  reading action/effect must first narrow kind. Without a handler, report uses the
  existing console fallback. Errors during reset no longer propagate to its caller.

### Patch Changes

- Updated dependencies [3a39e51]
- Updated dependencies [e89218e]
  - @gost-kit/common@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies [6723c38]
  - @gost-kit/common@0.2.0

## 0.1.0

### Minor Changes

- Initial public release of the Svelte 5 createStore binding for the GOST functional core.

### Patch Changes

- Updated dependencies
  - @gost-kit/common@0.1.0
