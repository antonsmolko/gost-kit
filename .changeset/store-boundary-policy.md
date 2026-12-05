---
'@gost-kit/eslint-config': minor
'@gost-kit/eslint-config-svelte': minor
---

Add opt-in createStoreBoundaryPolicies for eslint-plugin-boundaries 7. Applications map their store entrypoints and consumer roles once, permitting public useStore access, type-only RootStore imports in middleware, root state factories in reducer tests, and bootstrap/provider/factory access in composition roots. Append the fragments to the existing dependencies matrix; no architecture rules are enabled automatically.

Requires the application to install and register the peer eslint-plugin-boundaries@7.0.0. During adoption, map all existing incoming store allowances to roles before appending the helper: its initial deny supersedes earlier store permissions.

Only the store selector is required; omitted roles or entrypoints grant no external access. Role allowances also override earlier deliberate store denies; append stricter application disallows after the helper when needed.
