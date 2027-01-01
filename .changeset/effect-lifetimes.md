---
'@gost-kit/common': minor
'@gost-kit/svelte': minor
---

Store reset now aborts page effects by default and blocks their late dispatches. Use lifetime `session` for work that survives page changes and `app` for work that lasts until store.destroy(). Add ResetAction, DestroyAction and matching effects. Custom store implementations must provide destroy and forward the effect context.

Remove caller-provided `signal` from API effects. The store supplies the signal at execution time. Direct `api.request` calls still accept `signal`.

Use `effectPipeline(signal).step(...).run()` in custom effects to skip remaining steps when the lifetime ends.
