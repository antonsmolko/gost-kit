---
'@gost-kit/common': minor
'@gost-kit/svelte': minor
---

Expose retryAt on HTTP 429 failures with a usable Retry-After header. Pass a per-store createRetryManager() to the API or application effector to track the deadline for each operation. Use provideRetry and useRetry in Svelte for a reactive countdown. Requests are never retried automatically.

Add `guard.stringDigits` for nonempty ASCII digit strings of any length.
