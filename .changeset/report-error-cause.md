---
'@gost-kit/common': minor
---

Add `preserveCause: true` to `reportError` for explicitly reviewed Error chains.
The logger receives a new Error retaining the original cause and stack, with
metadata passed separately. Existing 0.10.0 calls keep category-only reporting.
Leave this option off for untrusted errors. The full chain is visible without redaction.
