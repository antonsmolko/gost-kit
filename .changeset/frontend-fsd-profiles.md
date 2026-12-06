---
'@gost-kit/eslint-config': minor
'@gost-kit/eslint-config-svelte': minor
'@gost-kit/eslint-plugin': minor
---

Add opt-in frontend and FSD profiles to the existing config factories. Project options describe source/generated/environment roles, TypeScript projects, semantic exceptions, nested modules and public store entrypoints instead of local rule objects. The packages own globals, resolver setup and plugin registration.

Extend prefer-guard with opt-in function/undefined checks (`checks: 'all'`), configurable consumer imports and Array.isArray diagnostics. Existing common-only checks remain the default. Function/array checks and potentially narrowing-sensitive comparisons are not automatically rewritten. Existing common-helper imports remain the default outside the configured frontend guard scope.

Store boundary policies now prevent overlapping component selectors from granting runtime access to middleware/reducers/tests. Explicit type, state-factory and composition permissions are applied afterward. Existing factory behavior otherwise stays unchanged without the new profiles.

Store target entrypoints require explicit opt-in; omitted public/state/type/bootstrap paths grant no corresponding access. Profile file roles are rooted at tsconfigRootDir, including monorepo invocations. FSD accepts an explicit source tsconfig and reports missing/invalid project configuration instead of silently omitting alias checks.
