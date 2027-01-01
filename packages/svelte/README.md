# @gost-kit/svelte

Reactive state for Svelte 5, driven by reducers and effects.
Keep state transitions in TypeScript and read the current state from Svelte
components.

## Install

Requires Node 26.x (`^26.0.0`) for installation/tooling and Svelte
`^5.57.2`. Node is not required in the browser. Use a Svelte build toolchain
that compiles the package's rune modules.

```sh
npm install @gost-kit/svelte @gost-kit/common svelte
```

## Create a store

This counter is a complete component example:

```svelte
<script lang="ts">
  import { createStore } from '@gost-kit/svelte';

  type Action = { type: 'IncrementAction' };

  const counter = createStore<number, Action, never>({
    initState: () => 0,
    reducer: (state) => {
      return { state: state + 1, effects: [] };
    },
    effector: async () => {},
  });

  const increment = () => {
    void counter.dispatch('root/IncrementAction');
  };
  const reset = () => {
    counter.reset();
  };
</script>

<p>{counter.state}</p>
<button type="button" onclick={increment}>Increment</button>
<button type="button" onclick={reset}>Reset</button>
```

For application-wide state, create the store once at the application's
composition root and provide the same instance to its components.
Reducers, actions and effect handlers come from
[@gost-kit/common](https://www.npmjs.com/package/@gost-kit/common);
the Svelte binding only supplies reactivity.

## State and factories

`createStore` accepts `StoreConfig` and returns `Store`, both public common types.
It replaces the complete state through `$state.raw`; it does not merge state
or deeply proxy it. Each store has independent state. Reducers must return
immutable replacements and preserve unchanged feature references.

`createStore` reads the `initState`, `reducer`, `effector`, and `onError` fields
once per call. The store keeps those function references for dispatch and
reset. Replacing a field on the original config affects future stores created
from that config. Existing stores keep the functions they received at creation.

`initState` is a synchronous zero-argument factory, called once at creation and
once per reset. Use a factory per scope and compose the root from them:

```ts
import { define } from '@gost-kit/common';

type UsersState = { names: string[] };
type RootState = { users: UsersState; authenticated: boolean };

const usersState = define.state<UsersState>((options = {}) => {
  return { names: [], ...options };
});
const rootState = define.state<RootState>((options = {}) => {
  return { users: usersState(), authenticated: false, ...options };
});

// Store config: initState: rootState
// Reducer test: rootState({ users: usersState({ names: ['Ada'] }) })
```

Allocate fresh nested defaults on each call. Overrides are shallow and used by
reference; the store does not clone them. `define.state(object)` shares nested
defaults. Primitive/array roots use the same replacement model; class instances
are outside the intended state contract.

## Reset

`store.reset()` restores fresh defaults. For a record with independent scopes,
`store.reset({ excluded: ['auth'] })` keeps the current auth reference and resets
other scopes. A missing/empty list means full reset. The entire root factory
runs, including excluded scopes, followed by one publication.

To keep just the city filter and the current session, use

```ts
store.reset({ excluded: ['auth', 'orders.filters.city'] });
```

Other filters and order errors reset to their factory values. A nested
exclusion keeps the value in memory. The store still writes the reset
scope using only its configured persistence fields.

Excluded values survive only for own keys present in both current and fresh
roots. Missing/inherited keys, including optional scopes added/deleted by
reducers, take their presence/value from the fresh root. Types permit partial
reset for fixed record roots; primitive/array/function/union roots support full
reset only. A union inside a scope is allowed. Runtime cannot detect erased
TypeScript unions.

Reset errors go to onError as `{ kind: 'reset', error }` and do not throw
outward. Validation/factory/read failures occur before writing; a write adapter
can already have side effects when it fails. Initial factory failures throw
during creation, before a store exists. By default, reset aborts page effects before replacing
state. Their late dispatches are ignored even when requests keep running.

Use `lifetime: 'session'` on effects such as session checks that must survive a
page reset. Call `store.reset({ lifetime: 'session' })` on logout to cancel
both levels. Effects with `lifetime: 'app'` live until teardown. Exclusions
preserve data independently of lifetime. The application chooses when to
reset, for example after a successful route guard and before page loaders.

Register cleanup once in the component that owns the store.

```ts
import { onDestroy } from 'svelte';

onDestroy(() => {
  store.destroy();
});
```

Destroy aborts all three lifetimes and stops new dispatches and resets.
Repeated calls are safe. The last state stays readable and pending hydration
cannot replace it. Previously queued storage writes can still finish.
Use `app/ResetAction` and `app/DestroyAction` with the common app handlers
for the same behavior through dispatch. See the [common lifetime guide](https://github.com/antonsmolko/gost-kit/blob/main/packages/common/README.md#effect-lifetimes).

## Persist selected fields

```ts
import { createCookieStorage, define, guard } from '@gost-kit/common';
import { createStore } from '@gost-kit/svelte';

const initState = () => ({
  sidebar: { status: { open: false, loading: false } },
});

const store = createStore<
  ReturnType<typeof initState>,
  { type: 'Toggle' },
  never
>({
  initState,
  persist: {
    storage: createCookieStorage(),
    prefix: 'admin',
    scopes: {
      sidebar: define.persistScope({
        fields: ['status.open'],
        validate: ({ status }) => guard.boolean(status.open),
      }),
    },
  },
  reducer: ({ sidebar: { status } }) => ({
    state: { sidebar: { status: { ...status, open: !status.open } } },
    effects: [],
  }),
  effector: async () => {},
});

await store.persistence?.ready;
await store.dispatch('root/Toggle');
await store.persistence?.flush();
```

The example stores the selected field under `admin:sidebar`. Each scope
inherits the shared adapter and defaults to its own name as the key.
Override `storage` or `key` inside a scope as needed. The optional prefix
also applies to custom keys. For example, `key: 'panel'` becomes
`admin:panel`. Use the original scope name with `remove` and `reset`.

To persist the entire status object, use `fields: ['status']`. This includes
`loading` and any future status fields. Restoration replaces the whole object.
If you use `validate`, check the object before reading its properties.

Each scope defaults to version `1`. Set `version: 2` alongside `fields`
to ignore previous records for that scope after an incompatible change.

The store starts with factory defaults and reads each key once. Await
`ready` before rendering if the first frame must include saved values.
Even synchronous adapters restore asynchronously. A read merges only
`status.open` into the current state, leaving `loading` untouched. If dispatch
changes a selected value before the read finishes, the store skips restoration
for that entire key. Setting `open` to its current value or changing only
`loading` still allows the saved `open` value to be restored.

Dispatch queues a snapshot when a selected value changes. Writes run in
order per key. `flush()` waits for reads and already queued operations.
Storage failures go to the scope's `onError({ operation, key, error })`
(default `console.error`). They do not reject dispatch, ready or flush.
Missing records and version mismatches are skipped silently. Invalid JSON
or a missing selected field in a matching version triggers `onError` with
`operation: 'get'`. In either case the entire scope keeps its current values.

Add a scope-level `validate` to check value types on reads and writes.
Defaults do not determine the allowed types.

`store.reset()` queues fresh factory values even during a pending read.
`store.reset({ excluded: ['sidebar'] })` leaves that scope's persistence
untouched. To delete only the saved entry, use
`await store.persistence?.remove('sidebar')`. This preserves in-memory
state and cancels restoration of that entry. A later edit or reset can
save it again. Without `persist` the store has no persistence controller.

See [@gost-kit/common](https://www.npmjs.com/package/@gost-kit/common)
for path limits, validation, versioning and storage adapters.

## Feature selectors

Select a feature before computing its presentation:

```ts
const user = $derived(root.state.user);
const view = $derived(userPresenter(user));
```

Here root is the application store and userPresenter is a pure function from
its presenter module. This fragment belongs in a Svelte component/rune module.
When the root is replaced, the selector reevaluates. If the selected reference
is unchanged, Svelte skips the downstream presenter. A direct
`$derived(userPresenter(root.state.user))` depends on root replacements instead.

## Effects and errors

State commits synchronously before effects start. Effects run in parallel;
`dispatch` waits for them and nested dispatches they await. Reducer/effect errors
are reported and `dispatch` resolves successfully. `onError` is synchronous and
not awaited; the default is console reporting, also used if the handler throws.

The package ships rune-bearing JavaScript and declarations, with Svelte as a
peer dependency. Calling `createStore` requires Svelte compilation, including
when the caller is an ordinary TypeScript module.

## Waiting to resend an email

Create a retry manager alongside each store. Pass that instance to
`createAppEffector` and provide it to descendants during root component
initialization. For example, with an existing API client and navigation adapter:

```ts
import { createAppEffector, createRetryManager } from '@gost-kit/common';
import { provideRetry } from '@gost-kit/svelte';

const retry = createRetryManager();
const handlers = createAppEffector<Paths, RootAction, RouteName, RootState>({
  api,
  navigation,
  retry,
});

provideRetry(retry);
```

Use these handlers in the store's existing effector composition. In the child
form, import the same operation used by the reducer.

```svelte
<script lang="ts">
  import { useRetry } from '@gost-kit/svelte';
  import { requestPasswordReset } from './api';

  const retry = useRetry(requestPasswordReset);
</script>

<button type="submit" disabled={retry.active}>
  {#if retry.active}
    Retry in {retry.remaining}s
  {:else}
    Send email
  {/if}
</button>
```

Read the getters reactively. In a presenter-based form pass `retry.remaining`
to the presenter alongside the form state to combine waiting and loading.
The last subscriber leaving stops the clock. Remounting reads the remaining
time from the deadline. The user must submit again after the wait.
