---
'@gost-kit/eslint-config-svelte': minor
---

Apply the shared statement-padding rule at the top level of Svelte instance and module scripts, including JavaScript scripts. Adjacent variable declarations remain grouped. Run ESLint with `--fix` to add missing blank lines. Existing rule options, severity, suppression comments and generated-source exclusions remain effective.

Preserve CRLF line endings in Svelte statement-padding autofixes, including existing function-body fixes and removal of blank lines with `blankLine: 'never'`.
