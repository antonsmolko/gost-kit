---
'@gost-kit/common': minor
---

Add typed `NavigateEffect` descriptions with default router navigation and explicit document navigation. The injected router/location adapter resolves names from route entries with a path field. Document paths and URLs require an exact normalized match in allowedDocumentUrls; the default empty list denies all document transitions. Support push/replace and asynchronous navigation through the existing effect-error flow.

Export AppEffect and createAppEffector to combine API, navigation and forwarded-action handlers. Move DispatchActionEffect from the example into common, and migrate the example to the shared app effector.
