---
'@gost-kit/eslint-config': patch
'@gost-kit/eslint-config-svelte': patch
---

Preserve CRLF in TypeScript and JavaScript statement-padding autofixes, including insertion and removal of blank lines in function bodies. Svelte now consumes the same base wrapper instead of keeping a separate normalization copy. Only generated edits are normalized; existing source, comments and template literals stay intact. Rule options, metadata and overrides remain unchanged.

When composing an upstream Stylistic preset, append only its `rules` (for example, `{ rules: stylistic.configs.recommended.rules }`). The base config now owns a wrapped plugin, so registering the original plugin again under `@stylistic` causes a duplicate-plugin error.
