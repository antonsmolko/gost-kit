---
'@gost-kit/common': minor
---

Use the client schema and action union in `ApiEffect<Paths, AppAction>` and `createApiEffector<Paths, AppAction>(api)`. The store can add new operations without a root operation union.

Replace `defineApiOperation<Paths>()` with `define.operation<Paths>()`, then describe requests with `createApiEffect(operation, options)`.

The effect stores the route in `operation` only. Remove `SingleApiOperation` and the operation-specific effect and effector type variants.
