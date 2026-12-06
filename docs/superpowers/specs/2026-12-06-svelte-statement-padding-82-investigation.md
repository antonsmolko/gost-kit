# Svelte statement padding #82: investigation

Status: owner selected the local Svelte adapter; implemented and verified.
Branch: `feature/gost-kit-82-svelte-statement-padding`, based on released main
`b908a8c63bac3d98aab1a9211f4778603b01a7a2`.

## Confirmed problem

The installed `@stylistic/eslint-plugin@5.10.0` skips statements whose parent is
`SvelteScriptElement`. Its padding rule recognizes Program/block/switch/TypeScript
statement containers and maintains a stack of scopes. Script roots are not among
those containers. The same source inside a function is checked correctly.

A diagnostic-only reproduction used the existing shared policy, `Linter`,
`svelte-eslint-parser@1.10.1` and `typescript-eslint@8.72.1`:

```svelte
<script lang="ts">
  const first = 1;
  const second = 2;
  console.info(first);
  console.info(second);
</script>
```

Result: no diagnostics at script root. Moving the four statements into an arrow
function produces two expected-blank-line diagnostics. Consecutive declarations
remain grouped, as requested by the owner.

## Upstream check

Fetched and inspected the published artifacts without changing repository
package dependencies:

- Installed Stylistic: 5.10.0.
- Latest published Stylistic checked: 6.0.1. The padding rule still excludes
  SvelteScriptElement and has no script-root scope listeners.
- Installed eslint-plugin-svelte: 3.24.0.
- Latest published eslint-plugin-svelte checked: 3.24.1. Its public rules/configs
  provide no statement-padding bridge. Its internal indent helpers concern
  indentation, not this rule's missing statement containers.
- The parser's script roots differ from ordinary Program nodes. There is no
  public defineScriptVisitor bridge in the inspected installed parser.

References:

- <https://eslint.style/rules/padding-line-between-statements>
- <https://www.npmjs.com/package/@stylistic/eslint-plugin/v/6.0.1>
- <https://www.npmjs.com/package/eslint-plugin-svelte/v/3.24.1>
- <https://github.com/sveltejs/svelte-eslint-parser/blob/main/docs/AST.md>

Upgrading either inspected package alone does not provide the required behavior.
No upstream issue, pull request or external message was created during this audit.

## Proposed delivery choices

1. Implement a Svelte-package adapter that delegates to the existing Stylistic
   rule under its existing rule ID and options. Provide an isolated statement
   parent view only to that rule, with an independent scope per script. The
   original AST, source text, locations and all other rule visitors remain
   untouched. Keep the upstream implementation responsible for policy matching,
   diagnostics, comments and fixes. Register the adapted plugin consistently
   across the Svelte factory's owned layers; consumers keep createSvelteConfig.
2. Prepare an upstream contribution and wait for a published release. This avoids
   a local compatibility layer but leaves delivery dependent on upstream review
   and release timing. The current published artifacts do not close #82.

The first choice is recommended for delivering support now. Do not copy the full
rule, patch installed node_modules, add a second formatting policy, or mutate the
shared AST. No new application-facing options or rule IDs are proposed.

## Verification required for the selected implementation

- Typed instance/module scripts and combined scripts, each with independent scope.
- JS script variants and ordinary TS/JS/rune-module regressions.
- Declaration/export groups, adjacent calls, if/return and ordinary functions,
  using the existing shared options and their precedence.
- Nested functions produce one diagnostic per missing blank line, without doubles.
- Shared AST identity/parent relationships remain unchanged for another rule.
- Markup, styles, object fields, comments, suppression targets and newline style
  remain intact. Fixes are idempotent and survive shared Prettier formatting.
- Existing rule overrides/severity and generated-source exclusions remain effective.
- Compile Svelte fixtures, run the Svelte CLI analysis, package/type checks and a
  public tarball consumer before PR delivery.

## Delivered adapter and evidence

The Svelte factory wraps its owned Stylistic registrations with one cached plugin
identity. Only the padding rule receives shallow root statement views with a
Program parent. Separate script scopes reuse upstream block scope listeners;
upstream flushes its pending pairs once at the real Program exit. Legacy reactive statements receive a LabeledStatement view so upstream label
unwrapping applies. Normal JS/TS files use the original visitors. The original source AST is never mutated.

Stylistic inserts LF in CRLF files. The adapter normalizes its generated edit text
to CRLF when needed, preserving upstream ranges and comment placement. Selectors
continue matching the actual Svelte AST; the adapter does not rewrite esquery
ancestry or introduce another statement policy.

Verification:

- Public-factory regression tests first failed on the missing instance/module
  root fixes, then passed with the adapter.
- 83 Svelte-config tests passed, including AST identity, script isolation,
  nested diagnostics, overrides, selectors, directives, CRLF and generated paths.
- Full `npm run check` passed: builds, tooling, lint, formatting, package type
  checks, workspace tests and the functional-core example checks.
- Svelte CLI analysis of a typed module/instance fixture reported no issues or
  suggestions. The example's svelte-check reported zero errors and warnings.
- A separate consumer installed the package tarball and used only the public
  factory. Three expected root diagnostics, exact autofix, compilation and a
  stable second fix passed. No test or fixture artifacts were packaged.

The minor changeset documents newly reported root diagnostics and the migration
command (`eslint --fix`). No dependency upgrades or upstream publication required.

Final independent review found one missing legacy reactive-statement case. Two
regression tests reproduced it before the private-view normalization was added;
both passed afterward. The AST observer also checks reactive node identity and
original type. The full check and packed consumer passed again after this fix.
No other findings remained.

## Published review follow-up

The CRLF removal regression was reproduced at both root and nested statement
boundaries. Generated edits now normalize CRLF, LF and lone CR to CRLF for CRLF
sources. LF sources retain upstream behavior. Tests verify exact output and a
stable second fix for both newline styles.

The full-factory object-layout case exercises `gost/object-literal-newlines`
(the rule's actual public ID) and statement padding in the same fix run, followed
by shared Prettier formatting and another ESLint/Prettier pass. Existing padding
fixtures already invoked Prettier; the new case closes the combined-rule gap.

The adapter explicitly validates the two upstream scope listeners before wiring
Svelte visitors and reports an incompatible Stylistic contract. Both missing
listener cases are covered. The synthetic Program starts with an empty body,
the presenter fixture's stray space is removed, and the changeset documents CRLF
changes for root and existing function-body fixes.
