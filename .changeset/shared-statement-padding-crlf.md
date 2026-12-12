---
'@gost-kit/eslint-config': minor
'@gost-kit/eslint-config-svelte': patch
---

Preserve CRLF in TypeScript and JavaScript statement-padding autofixes, including insertion and removal of blank lines in function bodies. Svelte now consumes the same base wrapper instead of keeping a separate normalization copy. Only generated edits are normalized; existing source, comments and template literals stay intact. Rule options, metadata and rules-only overrides remain unchanged.

When composing an upstream Stylistic preset, append only its `rules` (for example, `{ rules: stylistic.configs.recommended.rules }`). The base config now owns a wrapped plugin, so registering the original plugin again under `@stylistic` causes a duplicate-plugin error.

The line-ending wrapper applies only to `padding-line-between-statements`. Its CRLF detection includes CRLF inside literals; mixed source is preserved, and CR-only files and other Stylistic rules are outside this correction. The config-owned plugin exposes no upstream presets; import upstream preset `rules` separately.
