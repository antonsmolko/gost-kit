# Shared TypeScript conventions

Use the public API of `@gost-kit/common` for shared types and runtime guards.
Use `import type` for type-only imports. When importing values and types from
the same module, combine them with inline `type` specifiers, for example
`import { guard, type Rec } from '@gost-kit/common';`. Reuse an existing type when its semantics match
the required contract, rather than repeating its definition locally. For example,
use `Vdx<T>` for void unions and `AnyFn`, `AsyncFn`, `AsyncTap`, `Rec`
and other exported helpers where applicable.
Keep standard TypeScript utility types when no common helper adds meaning.
Do not change a domain contract to fit a helper.
Name the accumulator parameter in every `reduce` callback `acc`.

Omit TypeScript/JavaScript extensions and directory `index` names in source
imports. Keep the `.svelte` suffix for Svelte components and rune modules.
Package builds must resolve emitted imports to explicit `.js` paths.

Keep common runtime helpers in `packages/common/src/shared/lib`. Define guard
methods directly on the `guard` object; compose existing methods when needed
instead of declaring a separate function solely to assign it to a guard property.

Inside `packages/common`, use relative imports and avoid circular dependencies; elsewhere import through
`@gost-kit/common`. Keep each public type in its own file and re-export it from the
package's public entry point. Generated and third-party code need not be migrated.

Keep shared functional core types, handler composition and dispatch execution in
`packages/common/src/fc`. Domain-specific effects and effectors belong in their
domain modules, such as `api/domain/fc`, `navigation/domain/fc` and `app/domain/fc`. Put Svelte reactivity bindings
in `packages/svelte/src/shell/domain` and consume them through `@gost-kit/svelte`. The common package
must not depend on Svelte. Examples consume both packages through their public APIs.

Keep test files next to the implementation they cover. Exclude tests and test-only
helpers from distributed package artifacts.

Use descriptive generic parameter names, such as `TState`, `TAction`, `TEffect`
and `TStateOptions`, instead of single-letter names for application contracts.

Name presenter modules `<name>.presenter.ts`, for example `user.presenter.ts`,
and their colocated tests `<name>.presenter.test.ts`. This naming is a repository
convention; it does not prescribe a presenter class or factory.
