---
'@gost-kit/eslint-config': minor
'@gost-kit/eslint-config-svelte': minor
---

Add opt-in createStoreBoundaryPolicies for eslint-plugin-boundaries 7. Applications map their store entrypoints and consumer roles once, permitting public useStore access, type-only RootStore imports in middleware, root state factories in reducer tests, and bootstrap/provider/factory access in composition roots. Append the fragments to the existing dependencies matrix; no architecture rules are enabled automatically.
