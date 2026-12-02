---
'@gost-kit/common': minor
---

Configure an API operation's validator or mapper through `responsePipeline`. Replace a standalone `mapResponse: mapper` with `response: responsePipeline.map(mapper)`.

Defined operations retain the original `response` pipeline. Operations without a mapper pass their DTO through.
