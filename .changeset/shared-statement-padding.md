---
'@gost-kit/eslint-config': minor
'@gost-kit/eslint-config-svelte': minor
---

Extend the existing shared Stylistic padding rule to separate adjacent expression statements (including calls and await) and function declarations. Consecutive variable declarations remain grouped. Consumers receive the rule and plugin registration through createConfig/createSvelteConfig and can remove their local spacing block after upgrading.

This enables new error diagnostics; run ESLint autofix and retain application-owned generated-source exclusions. Svelte function bodies are supported; top-level script enforcement is tracked separately in #82. No new object-field or template formatting policy is introduced.
