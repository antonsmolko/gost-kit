---
'@gost-kit/common': minor
'@gost-kit/svelte': patch
---

Select a whole JSON object alongside individual fields with
`fields: ['filters', 'pagination.page']`. Restoration replaces the entire
selected object. Bump the scope version if existing records are incompatible.

Use `guard.jsonPrimitive` to check and narrow values to `JSONPrimitive`.
