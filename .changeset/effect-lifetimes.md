---
'@gost-kit/common': minor
'@gost-kit/svelte': minor
---

Store reset now aborts page effects by default and blocks their late dispatches. Use lifetime `session` for work that survives page changes and `app` for work that lasts until store.destroy(). Add ResetAction, DestroyAction and matching effect factories. Custom store implementations must provide destroy and forward the effect context.
