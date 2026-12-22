---
'@gost-kit/common': minor
'@gost-kit/svelte': patch
---

Separate forced persistence writes from scope exclusions. Direct callers of
`createPersistence` should replace `save(before, after, excluded)` with
`save(before, after, { force: true, excluded })` to preserve reset behavior.
The Svelte store handles this automatically. Dispatch still skips unchanged
selected values, so pending reads can restore them.
