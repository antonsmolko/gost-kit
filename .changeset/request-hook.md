---
'@gost-kit/common': minor
---

Add a synchronous `onRequest({ request })` option to both API client construction forms. It can mutate the prepared request before the selected transport runs. Exceptions prevent sending and follow existing failure normalization and reporting. Async hooks and replacement requests are not supported.
