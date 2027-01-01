# @gost-kit/common

## 0.17.0

### Minor Changes

- 548f822: Store reset now aborts page effects by default and blocks their late dispatches. Use lifetime `session` for work that survives page changes and `app` for work that lasts until store.destroy(). Add ResetAction, DestroyAction and matching effects. Custom store implementations must provide destroy and forward the effect context.

  Remove caller-provided `signal` from API effects. The store supplies the signal at execution time. Direct `api.request` calls still accept `signal`.

  Use `effectPipeline(signal).step(...).run()` in custom effects to skip remaining steps when the lifetime ends.

- afd22a9: Expose retryAt on HTTP 429 failures with a usable Retry-After header. Pass a per-store createRetryManager() to the API or application effector to track the deadline for each operation. Use provideRetry and useRetry in Svelte for a reactive countdown. Requests are never retried automatically.

  Add `guard.stringDigits` for nonempty ASCII digit strings of any length.

## 0.16.0

### Minor Changes

- e70e878: Add createErrorAlertEffect, createSuccessAlertEffect, createWarningAlertEffect and createInfoAlertEffect to @gost-kit/common. Each takes a message and returns a ShowAlertEffect for the existing app effector.
- 6610ce9: Use createAlertAdapter to show identical alerts only once until dismissal. Existing showAlert handlers keep their current behavior.

## 0.15.0

### Minor Changes

- d3ff64e: Register `AppAction<RouteName>` and `appReducer` under `app` to dispatch
  `app/NavigateAction` from UI components. Navigation uses the existing
  `NavigateEffect` adapter and requires no additional state.

## 0.14.0

### Minor Changes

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

### Patch Changes

- 8cdf2d3: Accept empty HTTP 202 responses as successful API results with undefined data.

## 0.13.0

### Minor Changes

- 667bdd5: Persist selected store fields with explicit per-scope versions, asynchronous restoration and ordered writes. Use the local storage or cookie adapter, or supply a custom storage implementation.

  Use `throwTypeError` to preserve the error type, formatted message and cause chain when reporting invalid input.

## 0.12.0

### Minor Changes

- 855f7e9: Show both the operation and its original diagnostic stack when every cause
  comes from the same copy of throwError. External and mixed chains still use
  categories by default. Review existing throwError messages and stacks before
  upgrading. Set preserveCause to false to retain category-only behavior.
  Navigation errors now omit rejected URLs and unknown target values.

## 0.11.0

### Minor Changes

- 1363440: Add `preserveCause: true` to `reportError` for explicitly reviewed Error chains.
  The logger receives a new Error retaining the original cause and stack, with
  metadata passed separately. Existing 0.10.0 calls keep category-only reporting.
  Leave this option off for untrusted errors. The full chain is visible without redaction.

## 0.10.0

### Minor Changes

- dd6bcae: Export reportError and ReportErrorParams for formatted error reporting with
  explicit diagnostic metadata and a cause category instead of raw exceptions.

  Add guard.typeError and guard.uriError for built-in error instance checks.

## 0.9.0

### Minor Changes

- 081e12d: Add optional operation `auth` metadata and an `onApiFailure` callback to API and
  application effectors. The callback can return a typed action that the effector
  dispatches before delivering the original operation error. Keep authentication
  policy in the consuming feature and preserve client failure observers.

### Patch Changes

- 081e12d: Correct the internal common helper directory from sharred to shared and update
  ESLint-generated internal guard imports. Public package imports are unchanged.

## 0.8.0

### Minor Changes

- 40832f1: Replace the logger factory with a shared logger object and remove custom style configuration. Use `logger.info(...)` and `logger.error(...)` instead of `logger().info(...)` and `logger().error(...)`. Styles are internal to each method; Error objects and optional context retain their existing behavior.

## 0.7.0

### Minor Changes

- 98d6561: Add formatLog to build log messages from module, optional stage and message independently of log level or output. Export its FormatLogParams contract.

  Use the formatter for navigation failure messages and the functional-core example's store error logger, including module and stage context.

  Add throwError to throw a formatted Error with optional original cause.

- 98d6561: Implement logger.error through console.error. Preserve Error objects and optional context, and support styled string messages without interpreting their placeholders.
- 98d6561: Add typed `NavigateEffect` descriptions with default router navigation and explicit document navigation. The injected router/location adapter resolves names from route entries with a path field. Document paths and URLs require an exact normalized match in allowedDocumentUrls; the default empty list denies all document transitions. Support push/replace and asynchronous navigation through the existing effect-error flow.

  Export AppEffect and createAppEffector to combine API, navigation and forwarded-action handlers. Move DispatchActionEffect from the example into common, and migrate the example to the shared app effector.

## 0.6.0

### Minor Changes

- 440cdfd: Replace `ApiEffect<Operation, SuccessAction, ErrorAction>` with `ApiEffect<Paths, AppAction>` and use `createApiEffector<Paths, AppAction>(api)`. The store can add new operations without a root operation union.

  Replace `defineApiOperation<Paths>()` with `define.operation<Paths>()`, then describe requests with `createApiEffect(operation, options)`.

  The effect stores the route in `operation` only. Remove `SingleApiOperation` and the operation-specific effect and effector type variants.

- efcb0d9: Add `define.config<Paths>()`, `ApiPaths<typeof config>` and `createApiClient(config, options)` to share provided headers between direct requests and API effects. Environment headers are declared per HTTP method and are not written by the client. Required request fields and headers not supplied by the configuration remain checked.
- 440cdfd: Configure an API operation's validator or mapper through `responsePipeline`. Replace a standalone `mapResponse: mapper` with `response: responsePipeline.map(mapper)`.

  Defined operations retain the original `response` pipeline. Operations without a mapper pass their DTO through.

  Simplify JSON media-type detection: combined Content-Type values are no longer checked separately.

- 894645f: Add a synchronous `onRequest({ request })` option to both API client construction forms. It can mutate the prepared request before the selected transport runs. Exceptions prevent sending and follow existing failure normalization and reporting. Async hooks and replacement requests are not supported.

## 0.5.0

### Minor Changes

- f83c627: Add an optional onFailure callback to createApiClient for observing normalized
  request failures. Request results and API effect callbacks keep their contracts.
- bd911ad: Add an optional response validation and mapping pipeline to API operations.
  Preserve validation errors and their paths for the effect error callback.
- a41f98e: Add appErrors methods for finding the first or all errors and messages by
  exact validation path or prefix.

## 0.4.0

### Minor Changes

- a5e85b8: Replace object dispatch calls with `dispatch('namespace/ActionType', payload)`.
  Action data moves to `action.payload`; payloads may have any declared type or be
  absent. Root calls use `root/ActionType`. Dispatch also accepts
  `{ action: 'namespace/ActionType', payload }`, including objects returned by API
  callbacks and held by custom effect handlers. Ordinary calls use the string form.

  Update the single-intent rule examples for the new dispatch syntax. Rule behavior
  is unchanged.

## 0.3.1

### Patch Changes

- 12b4d28: Rewrite package descriptions and README quick starts with installation requirements, complete examples and consumer-facing reference. Replace links that cannot resolve from npm package archives.

## 0.3.0

### Minor Changes

- 3a39e51: Add defineApiOperation and createApiEffect for reusable schema-typed API operations
  with DTO-to-domain mapping. The shared handler dispatches mapped results and
  routes mapper failures through onError.

  Breaking API changes: remove the raw ApiEffect<Paths, Action> format and the
  unused ApiRequest<Paths> type. To migrate, describe method/url/mapResponse with
  defineApiOperation<Paths>() and construct effects using
  createApiEffect(operation, options). Declare the effect type as
  ApiEffect<Operation, SuccessAction, ErrorAction>; type success/error actions
  separately. An omitted mapResponse uses identity. Direct api.request calls keep
  their method/path/options signature and schema-derived DTO result.

  Rename the effect table factory from createApiHandler to
  createApiEffector. Pass its returned table to effecting to build the
  executable effector.

  Export SingleApiOperation for typed wrappers that require one narrowed operation.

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

## 0.2.1

### Patch Changes

- 6c74d68: Expose a composed TypeScript policy for framework adapters without an ESLint
  reflection instance. Cover JSX/TSX with general checks and remove unused direct
  config dependencies. Reject ambiguous combined Content-Type values while
  preserving commas inside quoted parameters.

## 0.2.0

### Minor Changes

- 6723c38: Add a framework-independent OpenAPI client with centralized result/error handling
  and a reusable ApiEffect handler with typed request callbacks and awaited dispatch.

## 0.1.0

### Minor Changes

- Initial public release of shared TypeScript types, runtime guards, functional core composition and dispatch, application error helpers, and logging utilities.
