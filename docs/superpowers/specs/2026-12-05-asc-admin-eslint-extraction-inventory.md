# Shared ESLint configuration extraction from ASC Admin

The goal is to keep reusable rules in gost-kit and application-specific paths,
layer mappings and exceptions in ASC Admin. This inventory records candidates;
it does not approve enabling every additional rule in the base preset.

## Next transfer: #79

The shared padding-line rule already exists and @stylistic is already registered.
Extend the existing policy rather than adding a second plugin or local rule.
After publication, ASC Admin can remove its readability/padding block and its
direct Stylistic import/dependency if no other direct consumers remain.

Installed Stylistic 5.10.0 checks Program and ordinary block statements but not
SvelteScriptElement parents. Consequently it skips top-level Svelte script
statements. Tests reproduce this; the owner agreed to track that compatibility gap separately in
[gost-kit #82](https://github.com/antonsmolko/gost-kit/issues/82). It does not
block transfer of the existing configuration.

## Already supplied by GOST: remove duplicates only after parity verification

| Local configuration                                                         | Shared owner                             | Integration note                                                                 |
| --------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| js recommended                                                              | eslint-config                            | Check effective configuration before dropping the extra spread                   |
| Prettier compatibility and Svelte parser setup                              | eslint-config / eslint-config-svelte     | Keep project-specific parser-service options                                     |
| arrow-body-style                                                            | eslint-config                            | Preserve generated-source exclusions                                             |
| curly, eqeqeq, object-shorthand, no-param-reassign                          | eslint-config                            | Preserve any intentionally different local options                               |
| consistent-type-imports, no-import-type-side-effects, switch exhaustiveness | eslint-config                            | Compare complete option objects                                                  |
| button-has-type                                                             | eslint-config-svelte                     | Already enabled                                                                  |
| local prefer-guard                                                          | eslint-plugin, enabled with common: true | Verify parity and application guard aliases before removing local implementation |
| Store import roles                                                          | createStoreBoundaryPolicies (#80)        | Map existing permissions and prohibitions; keep the application layer matrix     |

## Reusable candidates requiring separate rule choices and tests

| Local configuration                                                  | Candidate library owner                       | Decision needed                                                                      |
| -------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------ |
| Additional recommendedTypeChecked rules and no-unnecessary-condition | eslint-config                                 | Compare against the selected shared TS policy; do not assume equal presets           |
| func-style, no-implicit-coercion, prefer-template                    | eslint-config                                 | Define shared behavior and adoption impact                                           |
| no-console and no-warning-comments                                   | eslint-config                                 | Define allowed sinks and whether comment reminders are library policy                |
| complexity, max-depth, max-lines-per-function, max-params            | Optional shared maintainability policy        | Agree severities/thresholds rather than copying application warning settings blindly |
| svelte/no-target-blank, svelte/prefer-const                          | eslint-config-svelte                          | Verify against existing Svelte policy and test behavior                              |
| svelte/max-lines-per-block                                           | Optional shared Svelte maintainability policy | Agree thresholds and generated-source treatment                                      |
| Browser versus Node/test globals and restrictions                    | Shared environment configuration              | Define explicit scopes while leaving application file selection configurable         |

## Remains application-owned

- FSD slice classifications, module aliases, route/auth/stand ownership and public entrypoint paths.
- Generated/vendor files and schema exclusions, including shared/ui.
- Actual browser, Node, test, composition-root and middleware paths.
- ProjectService allowDefaultProject/defaultProject and tsconfig locations.
- Exceptions for specific iteration/async modules, default-export entrypoints and auth-audit counters.
- RootStore/route type placement: never allow source-to-e2e imports to compensate for composition layout.

Transfer order: finish #79, then agree the additional general rule group, then
Svelte-specific candidates and optional maintainability/environment helpers.
ASC Admin removes each local duplicate only after the corresponding library
version is published and its effective configuration is checked.
