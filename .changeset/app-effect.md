---
'@gost-kit/common': minor
---

Replace `ApiEffect<Operation, SuccessAction, ErrorAction>` with `ApiEffect<Paths, AppAction>` and use `createApiEffector<Paths, AppAction>(api)`. The store can add new operations without a root operation union.

Replace `defineApiOperation<Paths>()` with `define.operation<Paths>()`, then describe requests with `createApiEffect(operation, options)`.

The effect stores the route in `operation` only. Remove `SingleApiOperation` and the operation-specific effect and effector type variants.
