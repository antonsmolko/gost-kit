---
'@gost-kit/common': minor
'@gost-kit/svelte': minor
---

Keep individual fields during reset with typed paths such as
`store.reset({ excluded: ['auth', 'orders.filters.city'] })`.
Other fields reset to their factory values. Persistence still writes only
the fields configured for each scope.
