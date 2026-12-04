---
'@gost-kit/common': minor
---

Add `define.config<Paths>()`, `ApiPaths<typeof config>` and `createApiClient(config, options)` to share provided headers between direct requests and API effects. Environment headers are declared per HTTP method and are not written by the client. Required request fields and headers not supplied by the configuration remain checked.
