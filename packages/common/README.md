# @gost-kit/common

TypeScript types, runtime guards, reducers, effects and a typed API client.
The state and request code works without a frontend framework. Use
[@gost-kit/svelte](https://www.npmjs.com/package/@gost-kit/svelte) to connect
reducers to reactive Svelte state.

## Install

Requires Node 26.x (`^26.0.0`) in your installation/tooling environment.

```sh
npm install @gost-kit/common
```

## Start with a reducer

A reducer takes state and an action, then returns the next state and effects.
Handlers describe transitions; `reducing` turns their table into a reducer.

```ts
import { define, reducing, type Reducer } from '@gost-kit/common';

type State = { count: number };
type Action = { type: 'IncrementAction' };

const handlers = define.reducer<State, Action>()({
  IncrementAction: ({ state }) => {
    return { state: { count: state.count + 1 } };
  },
});
const reducer: Reducer<State, Action, never> = reducing({ root: handlers });

const commit = reducer({ count: 0 }, { type: 'IncrementAction' });
// commit.state: { count: 1 }
// commit.effects: []
```

The reducer does not perform requests or mutate its input. Test it by checking
the returned state and effects directly.

## Types and guards

Import shared types and guards from the package root:

```ts
import { guard, type Nlx } from '@gost-kit/common';

const readName = (value: unknown): Nlx<string> => {
  if (guard.string(value)) {
    return value;
  }

  return null;
};
```

`Ulx<T>`, `Nlx<T>`, `Nil<T>` and `Vdx<T>` describe unions with undefined,
null, null/undefined and void respectively. `JSONValue` and `JSONObject`
describe JSON data, including null and excluding undefined. Function, collection
and object helpers are also exported.

Use `guard.jsonPrimitive(value)` to narrow an unknown value to
`JSONPrimitive` (a string, finite number, boolean or null).

A guard checks the condition it names. Collection guards do not validate their
elements; validate the full contract before using external data. `guard.number`
excludes NaN and Infinity. `guard.typeError` and `guard.uriError` recognize
built-in error instances, including subclasses, rather than matching `name`.
`safeRun.sync` and `safeRun.async` preserve thrown
Error instances and wrap other values in Error with the original value as cause.

## Typed state paths

`GeneratePaths<TState>` includes whole branches and their nested fields.

```ts
import type { GeneratePaths } from '@gost-kit/common';

interface RootState {
  orders: { filters?: { city: string } };
  cache: Set<string>;
}

type FormLeaveGuardPath = GeneratePaths<RootState>;
// 'orders' | 'orders.filters' | 'orders.filters.city' | 'cache'
```

Paths use declared, nonempty string keys without dots and stop at eight
segments. For a field such as `users: Record<string, User>`, select
`users` as a whole.
Optional and nullable branches support nested paths. Arrays, other iterables,
dates, functions and union branches can be selected only as a whole.
Use `PersistField<TScope>` for storage selection, which has stricter rules.

## Find validation errors by path

Pass `{ errors, path, match? }` to any `appErrors` method:

- `get` returns all matching errors. `getMessages` returns their messages.
  Both preserve list order and return `[]` when no errors match.
- `getOne` returns the first error. `getMessage` returns its message.
  Both return `undefined` when no error matches. `getMessage` returns `''`
  when the matching error has an empty message.

Exact matching compares every string segment. Use string indices for array
entries and `[]` for form-level errors. Set `match: 'prefix'` to include
the path itself and its descendants. In prefix mode `[]` selects all errors.

```ts
import { appError, appErrors } from '@gost-kit/common';

const namePath = ['items', '0', 'name'] as const;
const errors = [
  appError({ path: namePath, message: 'Enter a name' }),
  appError({ message: 'Check the form' }),
];

const nameError = appErrors.getOne({ errors, path: namePath });
const nameMessage = appErrors.getMessage({ errors, path: namePath });
const formErrors = appErrors.get({ errors, path: [] });
const rowMessages = appErrors.getMessages({
  errors,
  path: ['items', '0'],
  match: 'prefix',
});
```

## State factories

Use a factory for each scope and compose them in the root factory. Allocate
fresh nested defaults on every call:

```ts
import { define } from '@gost-kit/common';

type UsersState = { names: string[] };
type RootState = { users: UsersState };

const usersState = define.state<UsersState>((options = {}) => {
  return { names: [], ...options };
});
const rootState = define.state<RootState>((options = {}) => {
  return { users: usersState(), ...options };
});

const initial = rootState();
const withUsers = rootState({ users: usersState({ names: ['Ada'] }) });
```

Factories must accept a call without options. Overrides are shallow and keep
the supplied references, including explicit null/undefined when allowed by the
state type. `define.state(object)` is also supported, but its nested defaults
are shared; it does not produce independent nested objects.

## Compose feature handlers

`define.reducer<TState, TAction, TEffect, TRootState>()` defines a complete
handler table. Effect types default to never. Handlers receive
`({ state, action }, rootState)`; both states are deeply readonly at compile
time. There is no runtime freezing.

`ScopedActions` adds namespaces to feature-local actions. Local actions must
not declare a scope field; that field is reserved for routing.

```ts
import {
  define,
  reducing,
  scope,
  type Reducer,
  type ScopedActions,
} from '@gost-kit/common';

type UsersState = { name: string };
type RootState = { users: UsersState };
type UserAction = { type: 'RenameAction'; payload: { name: string } };
type Action = ScopedActions<{ users: UserAction }>;

const userHandlers = define.reducer<UsersState, UserAction, never, RootState>()(
  {
    RenameAction: ({ action }) => {
      return { state: { name: action.payload.name } };
    },
  },
);
const reducer: Reducer<RootState, Action, never> = reducing({
  users: scope('users', userHandlers),
});

const commit = reducer(
  { users: { name: '' } },
  { scope: 'users', type: 'RenameAction', payload: { name: 'Ada' } },
);
```

Object actions passed directly to a reducer or returned by API callbacks use
scope and type for routing, with data in action.payload. Root object actions
may omit scope. The action namespace and state property name can differ.

`scope` replaces only its selected property and passes effects through. An
omitted state or the same feature reference preserves the root reference.
`reducing` normalizes omitted state/effects to a complete commit. Give it a
Reducer annotation or explicit generics; without a contract, nonempty maps are
rejected. Use `reducing({})` for never actions.

Missing/optional handlers and literal-map unknown or duplicate keys are rejected.
Structural maps can contain additional keys; object spreads can overwrite keys
before composition sees them. `ExactState` checks nested shapes but compatible
union members can hide extra fields in mixed arrays. `ExactStateStrict` checks
those variants too; it is exported separately and is not used by define.reducer.

## Dispatch and effects

`define.effector<Action, Effect>` defines effect handlers.
`effecting(...tables)` composes a statically known tuple with one handler per
effect type; missing/optional handlers, duplicates and dynamic arrays are rejected.
`effecting()` supports never effects. Effects route by type, without action scopes.

`createDispatch` connects a reducer/effector to readState and writeState callbacks.
Using the reducer from the first example:

```ts
import { createDispatch } from '@gost-kit/common';

let state: State = { count: 0 };
const dispatch = createDispatch<State, Action, never>({
  reducer,
  effector: async () => {},
  readState: () => {
    return state;
  },
  writeState: (next) => {
    state = next;
  },
  onError: (failure) => {
    console.error(failure);
  },
});

await dispatch('root/IncrementAction');
// state.count: 1
```

The first argument selects a typed namespace/action path. The second argument
has that action's declared payload type. Payloads may be objects, primitives,
arrays or other values; actions without data need no second argument.

```ts
import type {
  Dispatch,
  DispatchArguments,
  ScopedActions,
} from '@gost-kit/common';

type UserAction =
  | { type: 'LoadAction' }
  | { type: 'SetPageAction'; payload: number }
  | { type: 'SelectAction'; payload: string[] }
  | { type: 'FiltersAction'; payload?: { active: boolean } };
type UserActions = ScopedActions<{ users: UserAction }>;
declare const send: Dispatch<UserActions>;

await send('users/LoadAction');
await send('users/SetPageAction', 2);
await send('users/SelectAction', ['1', '2']);
await send('users/FiltersAction');

const replay = (args: DispatchArguments<UserActions>) => {
  return send(...args);
};

await replay(['users/SetPageAction', 2]);
```

For saved or computed intents, keep the path and payload together as a
`DispatchArguments` tuple and spread it into dispatch. An independently computed
union of paths does not establish which payload belongs to the selected path.

Optional payloads and object payloads with no required fields may be omitted.
`ActionInput<TAction>` reflects that omission in reducer and error-handler inputs.
Malformed paths are reported as `{ kind: 'dispatch', path, error }`, before state
is read; dispatch still resolves. Unknown handlers retain the reducer's existing
behavior. Types validate calls; payload data is not validated at runtime.

Dispatch also accepts an object with the same typed path and payload:

```ts
await send({ action: 'users/SetPageAction', payload: 2 });
await send({ action: 'users/LoadAction' });
```

Prefer string calls in ordinary code. API callbacks and custom effect descriptions
return `{ action, payload }` objects that can be passed directly to dispatch.

State commits synchronously before effects start. Effects run in parallel;
dispatch waits for all of them and for nested dispatches awaited by those effects.
Reducer/effect errors go to synchronous onError; dispatch still resolves
successfully. A pending effect keeps dispatch pending. onError is not awaited;
without it errors go to console. A throwing onError uses a console fallback.

The logger prototype only outputs info; error/warn/trace/debug are currently
no-ops. Do not use those methods as an application error reporter. info passes
messages as data to a fixed console format, so `%s`/`%o` stay literal and do not
consume the payload. `logReducer` includes feature scopes in titles; root actions
and effects use plain type names.

## Reset adapters

`createReset({ initState, readState, writeState, onError })` supplies synchronous
reset for a framework adapter. Construction does not initialize state. Each
reset calls initState() without arguments and publishes one fresh root.

`reset({ excluded: ['auth'] })` preserves current own-key values by reference
only when they also exist in the fresh root. Missing/inherited keys are skipped.
The entire factory runs, including excluded scopes. Neither root is mutated;
an empty list means full reset.

Use dot paths to keep individual fields while resetting their siblings.

```ts
reset({ excluded: ['auth', 'orders.filters.city', 'orders.filters.page'] });
```

This keeps the entire `auth` object and two filters. Other filters and order
errors come from the factory. A parent path keeps the whole branch regardless
of list order. Each segment must be an own property in both states. A literal
root key containing dots takes precedence if present in either state.
TypeScript suggests paths up to eight segments deep. Select arrays and
union branches as a whole.

Types limit partial reset to fixed record roots with independent scopes.
Primitive/array/function/union roots support full reset; unions inside scopes
are allowed. Runtime checks cannot recover erased TypeScript unions. Non-array
excluded values report TypeError before the factory/state callbacks run.

Reset failures go to onError as `{ kind: 'reset', error }`, without an action,
and do not throw outward. Factory/read/validation failures occur before writing;
a write adapter can already have side effects when it throws. Without onError,
the console reporter is used. Narrow StoreError by kind before accessing action
or effect. The store wraps this state operation with lifetime management.

## Effect lifetimes

A store owns three abort signals. Each effect uses the current signal for its
`lifetime` when execution starts. The default is `page`.
`EffectLifetime` covers all three levels. `ResetLifetime` accepts only `page`
and `session`.

| Boundary                               | Work that stops  | Work that continues |
| -------------------------------------- | ---------------- | ------------------- |
| `store.reset()`                        | Page             | Session and app     |
| `store.reset({ lifetime: 'session' })` | Page and session | App                 |
| `store.destroy()`                      | All three        | None                |

The application chooses these boundaries. Reset after a page guard succeeds,
before starting loaders. End a session on confirmed expiry, logout or a change
of user. A network failure alone need not end the session. `excluded` only
preserves state. Keeping a field does not keep its page effects alive.

Set the lifetime on each use of an operation. For example, a session check
can survive navigation while a password reset form uses the default.

```ts
createApiEffect(checkSession, {
  lifetime: 'session',
  defaultError,
  onSuccess,
  onError,
});
```

The API effector passes the store signal to `api.request`. Remove any explicit
`signal` from `createApiEffect` options and choose a `lifetime` instead. Direct
`api.request` calls still accept a caller signal. When the store ends the lifetime,
the effector skips outstanding success, shared failure and local error
callbacks, even when a transport ignores cancellation or mapping finishes
late.
The low-level client's `onFailure` observer is independent of store delivery.
Aborting a request cannot undo a server mutation. No POST is retried.
Requests within a single lifetime still run concurrently.

### Reset and destroy through actions

Use `AppAction<RouteName, RootState>` and
`AppEffect<Paths, RootAction, RouteName, RootState>` with `appReducer` and
`createAppEffector<Paths, RootAction, RouteName, RootState>`. The state
parameter enables typed exclusions. With no state parameter, omit exclusions.

```ts
void store.dispatch('app/ResetAction', { excluded: ['auth.user', 'sidebar'] });
// The new page can read store.state here, before awaiting dispatch.
await store.dispatch('app/ResetAction', {
  lifetime: 'session',
  excluded: ['sidebar'],
});
await store.dispatch('app/DestroyAction');
```

A reducer can also return the effects directly. The reset depth lives in
`options.lifetime`. The next effect starts with the updated state and a fresh
page signal.

```ts
ReceiveLogoutSuccess: () => ({
  effects: [
    { type: 'ResetEffect', options: { lifetime: 'session', excluded: ['sidebar'] } },
    { type: 'NavigateEffect', target: 'login' },
  ],
}),
Dispose: () => ({ effects: { type: 'DestroyEffect' } }),
```

`{ type: 'ResetEffect' }` and `dispatch('app/ResetAction')` both perform a page
reset. A destroy effect stops the list. Destroy is synchronous and idempotent,
including calls from cleanup. State remains readable. Later reset and dispatch
calls do nothing. Other stores keep their own signals.

### Effect pipelines

Use `effectPipeline(signal)` when a handler needs several steps. Each step
receives the resolved value of the previous one. Calling `run()` starts the
first step immediately and returns a `Promise<void>`.

```ts
import { effectPipeline } from '@gost-kit/common';

const loadStatus = (signal: AbortSignal) => {
  return effectPipeline(signal)
    .step(() => getStatus({ signal }))
    .step(mapStatus)
    .step((status) => dispatch('jobs/UpdateStatus', status))
    .run();
};
```

The pipeline checks the signal before each step. An abort skips remaining
steps. A step already running must use the signal itself to stop early.
A thrown error or rejected promise rejects `run()`. Await it in the handler
so the store can report failures while the effect is current.

The API effector uses this sequence for the request, response processing,
shared failure action and local callback. If the shared action ends the
session, the local callback is skipped for an expired effect.

### Custom effects and migration

Existing effects now lose their ability to dispatch after a page reset.
Mark longer work explicitly, for example
`{ type: 'PollingEffect', lifetime: 'app' }`. Use `EffectTrigger` to include the optional
`lifetime` field, for example `type PollingEffect = EffectTrigger & { type: 'PollingEffect' }`. Use the handler's dispatch for results. Check the
signal before external side effects and release resources on abort.

```ts
PollingEffect: async ({ signal, dispatch }) => {
  if (!signal || signal.aborted) {
    return;
  }

  const timer = setInterval(() => {
    void dispatch('jobs/Poll');
  }, 5000);
  const unsubscribe = subscribeToUpdates(() => {
    void dispatch('jobs/Refresh');
  });

  signal.addEventListener('abort', () => {
    clearInterval(timer);
    unsubscribe();
  }, { once: true });
},
```

The store cannot stop arbitrary promises, undo an external call or protect
an independently captured store dispatch. Dispatch still waits for started
handlers to settle. Use `createStoreRuntime(dispatchConfig, reset)` for a
custom shell and expose its `dispatch`, `reset` and `destroy`. Forward the
third argument of a wrapped effector to the inner effector. The lower-level
`createDispatch` and direct handler calls have no store lifetime by themselves.

## Persistence adapters

Supply a shared adapter in `persist.storage` and select fields in
`persist.scopes`. Custom adapters implement three methods. Each
method can also return a promise. Use `null` for a missing key.

```ts
import type { PersistStorage } from '@gost-kit/common';

const entries = new Map<string, string>();
const memory: PersistStorage = {
  get: (key) => entries.get(key) ?? null,
  set: (key, value) => {
    entries.set(key, value);
  },
  remove: (key) => {
    entries.delete(key);
  },
};
```

`createLocalStorage()` accesses browser storage for the current origin on
each operation. The factory can run during SSR. Calling a method without
browser storage throws a formatted error. Access and quota errors retain
the browser exception in `cause`. When used with persistence, failures go
to the scope's `onError`.

`createCookieStorage()` uses
`document.cookie` with URL encoding, a one-year lifetime, `Path=/` and
`SameSite=Lax`. Pass `{ maxAge: 3600 }` for one hour or `{ maxAge: null }`
for a session cookie. Keep cookies small. They are readable by scripts and sent
with matching requests. Keep secrets out of both adapters. Both factories are safe
to call during SSR. Cookie operations require a browser document and throw
a formatted error when it is unavailable. Persistence routes that error to
the scope's `onError`. For server-side cookies, supply a custom adapter that
reads the current request's `Cookie` header and writes `Set-Cookie` headers
on the response.

Select individual fields, whole objects or arrays with relative paths
such as `status.open` (up to eight nonempty segments). Use plain JSON data
with stable keys. All selected fields must exist in the initial state. Invalid
paths or duplicate keys on the same adapter instance fail at setup.
Reuse an adapter instance for scopes sharing a storage namespace.

```ts
import { createCookieStorage, createLocalStorage } from '@gost-kit/common';

const persist = {
  storage: createCookieStorage(),
  prefix: 'admin',
  scopes: {
    sidebar: { fields: ['status.open'] },
    staff: {
      storage: createLocalStorage(),
      key: 'staff',
      version: 2,
      fields: ['filters', 'pagination.page'],
    },
  },
} as const;
```

This saves `admin:sidebar` in a cookie and `admin:staff` in local storage.
Restoring `staff` replaces the entire `filters` object and updates only
`pagination.page`, leaving `pagination.limit` unchanged. Selecting both
`filters` and `filters.city` has the same effect as selecting `filters` alone.

New fields inside a selected object are saved automatically. Select individual
fields to keep transient or sensitive values out of storage. Replace the object
when editing it, since change detection compares references. Use plain objects
and arrays. Convert dates, sets and maps to JSON values before saving.

Each key holds JSON such as
`{"version":1,"data":{"status":{"open":true}}}`. Each scope defaults to
version `1`. Set `version` explicitly when a change to the fields or their
meaning makes previous records incompatible. Changing `fields` alone
does not bump the version. A version mismatch leaves the scope at its
defaults without migration.

When using `createPersistence` directly, call `save(before, after)` after
dispatch. Only changes to selected values queue writes. Use
`save(before, after, { excluded })` to skip scopes. For a reset, use
`save(before, after, { force: true, excluded })` to write even unchanged
values for all remaining scopes. Passing an array as the third argument
now throws a `TypeError`.

A pending read can still restore saved values for an excluded scope or for
a scope whose selected values did not change. A forced write prevents
restoration only for the scopes it includes.

The store checks that selected paths exist and excludes unselected fields.
It does not infer value types from defaults. If `userId` starts at `1`
and you explicitly set it to `null`, the store saves and restores `null`.
It rejects `NaN` and infinite numbers.

When saving a whole object, JSON serialization omits properties whose
value is `undefined`. A directly selected field or array element with value
`undefined` fails validation.

Use a synchronous `validate` to enforce value types and business rules
on both writes and reads. For a nullable numeric ID, use
`validate: ({ userId }) => guard.nlx(userId) || guard.number(userId)`.

Use `define.persistScope` for autocomplete inside `validate`. It infers the
nested keys from literal paths. Each selected value, including a whole
object, remains `unknown` until checked.
The store configuration checks the paths against the scope's state type.

```ts
import { define, guard } from '@gost-kit/common';

const staff = define.persistScope({
  fields: ['pagination.page', 'tags'],
  validate: ({ pagination, tags }) => {
    return (
      guard.positiveSafeInteger(pagination.page) &&
      guard.array(tags) &&
      tags.every(guard.string)
    );
  },
});

// Use staff in persist.scopes alongside other scopes.
```

## API requests

`createApiClient` wraps openapi-fetch with one response/error policy. Supply an
OpenAPI paths type and a base URL. This small schema illustrates a GET endpoint;
a generated paths type can replace it:

```ts
import { createApiClient } from '@gost-kit/common';

type UserDto = { id: number; full_name: string };
type Paths = {
  '/users/{id}': {
    get: {
      parameters: { path: { id: number } };
      responses: {
        200: { content: { 'application/json': UserDto } };
      };
    };
  };
};

const api = createApiClient<Paths>({ baseUrl: 'https://api.example.test' });
const result = await api.request('get', '/users/{id}', {
  params: { path: { id: 1 } },
});

if (result.type === 'ok') {
  console.log(result.data);
} else {
  console.error(result.error.kind);
}
```

Method, path, required options and successful DTO type come from the schema.
Methods are lowercase. Body and params are separate; there is no arbitrary
response-type generic. Headers, credentials, fetch injection and serializers
follow [openapi-fetch options](https://openapi-ts.dev/openapi-fetch/api).
No browser origin, storage or backend error envelope is assumed.

ApiResult is either `{ type: 'ok', data }` or `{ type: 'error', error }`:

- JSON null is preserved. Empty 202 Accepted, 204 and HEAD produce undefined.
  A 202 with a body still requires JSON. Other successful
  empty/non-JSON responses fail as contract errors. JSON and application/*+json
  media types are accepted. Combined Content-Type values are rejected, even
  identical ones; commas inside quoted parameters are allowed.
- Failure kinds are http, network, contract and aborted, with optional status
  and AppError[]. HTTP errors take precedence over successful-response checks.
  Invalid JSON is contract; rejected AbortError/TimeoutError or a rejection
  with an aborted signal is aborted. Other transport rejections are network.
- Failures do not retain raw bodies, requests, responses or original exceptions.
  Status may be unavailable if parsing fails before returning a response.
- Set mapErrors(body, response) once to convert parsed backend HTTP failures to
  AppError[]. Its default is an empty array. Validate its external input;
  exceptions from mapErrors propagate unchanged.
- Set `onFailure(failure)` to observe normalized failures for one client.
  It runs synchronously once per failed request for all four kinds (`http`,
  `network`, `contract`, and `aborted`), after `mapErrors` for HTTP failures.
  The callback receives the same `ApiFailure` that `request()` returns in its
  `ApiResult`. Treat the failure and its nested errors as read-only.
  A thrown exception from `onFailure` is reported to `console.error`. If
  `mapErrors` throws, the request rejects before there is a failure to observe.

For example, an application can connect session handling to its protected
client. This example uses `Paths` from above and assumes `mapErrors` normalizes
the backend's error code into `AppError.code`.

```ts
import { createApiClient, type ApiClientOptions } from '@gost-kit/common';

const createProtectedApi = (
  mapErrors: NonNullable<ApiClientOptions['mapErrors']>,
  onSessionExpired: () => void,
) => {
  return createApiClient<Paths>({
    baseUrl: 'https://api.example.test',
    mapErrors,
    onFailure: ({ kind, status, errors }) => {
      if (
        kind === 'http' &&
        status === 401 &&
        errors.some(({ code }) => {
          return code === 'invalid_session';
        })
      ) {
        onSessionExpired();
      }
    },
  });
};
```

Only JSON parsing is supported. parseAs text/blob and automatic response-shape
validation are not included. OpenAPI types alone do not validate runtime DTOs.
Authentication, retries and cancellation policy remain application concerns.

## Waiting after HTTP 429

The API client converts a positive `Retry-After` delay or future HTTP date on
a 429 response into `failure.retryAt` (Unix milliseconds). Missing, invalid
or expired values leave the usual error path available without a countdown.
The server enforces the limit. The client never resends a request automatically.

To display a countdown in the UI, create one manager per store
and supply it when composing the handler table.

```ts
import { createApiEffector, createRetryManager } from '@gost-kit/common';

const retry = createRetryManager();
const handlers = createApiEffector<Paths, RootAction>(api, { retry });
```

With `createAppEffector`, pass `{ api, navigation, retry }` instead. Keep using
the same operation object in `createApiEffect` and the UI. All parameters of
that operation share a deadline. Independently defined operations and managers
have separate limits. Concurrent 429s keep the later deadline.

The manager stores only deadlines. Disable the submit button in the UI while
the countdown is active. Explicit dispatches still reach the API and process
the new response normally, including any error callbacks.

`retry.remaining(operation)` returns whole seconds rounded up.
`retry.subscribe(operation, update)` returns an unsubscribe function. The
manager runs one clock while observed operations are waiting. Deadlines survive
form unmount and store reset within the same manager. Use a new manager for
each new store. There is no persistence across reloads or tabs.

## API operations and effects

Define an operation in the data/API layer, then bind its result to actions.
Using a generated `Paths` and an `api` typed as `ApiClient<Paths>`:

```ts
import {
  createApiEffect,
  define,
  createApiEffector,
  effecting,
  responsePipeline,
  type ApiEffect,
  type AppError,
  type Effector,
} from '@gost-kit/common';

const loadUser = define.operation<Paths>()({
  method: 'get',
  url: '/users/{id}',
  response: responsePipeline.map((dto) => {
    return { id: String(dto.id), name: dto.full_name };
  }),
});

type SuccessAction = {
  type: 'UserLoadedAction';
  payload: { user: { id: string; name: string } };
};
type ErrorAction = {
  type: 'UserLoadFailedAction';
  payload: { errors: AppError[] };
};
type Action = SuccessAction | ErrorAction;
type Effect = ApiEffect<Paths, Action>;

const effect: Effect = createApiEffect(loadUser, {
  params: { path: { id: 1 } },
  defaultError: {
    code: 'LOAD_FAILED',
    message: 'Could not load user',
    path: [],
  },
  onSuccess: (user) => {
    return { action: 'root/UserLoadedAction', payload: { user } };
  },
  onError: (errors) => {
    return { action: 'root/UserLoadFailedAction', payload: { errors } };
  },
});
const effector: Effector<Action, Effect> = effecting(
  createApiEffector<Paths, Action>(api),
);
// In a reducer, return { state: loadingState, effects: [effect] }.
```

Construction returns a plain object and performs no request, mapping or dispatch.
The effect holds type ApiEffect, the operation, request options and callbacks. Effect metadata is removed before the handler calls api.request;
the transport receives only the method, URL and request options. Reducer tests
can assert type, operation and payload. Method/url belong to the operation;
data/API modules do not import feature actions.

The mapper receives the schema DTO. Its return type (Awaited for async mapping)
determines onSuccess data. Without a mapper the operation uses identity. JSON
null and undefined from empty 202, 204 or HEAD reach the mapper unchanged. Direct api.request still
returns DTOs. Mappers are application code, not automatic runtime validators.

Define operations with `define.operation<Paths>()` to check the HTTP contract.
`createApiEffect` checks request options when a reducer creates the effect. The root
effect type checks the action returned by each callback. Applications can use the
library's `AppEffect<Paths, RootAction, NavigationTarget>` for API, navigation, alerts
and forwarded actions. New operations
need a definition and a call to `createApiEffect` where a reducer needs them.

To migrate from a root operation union, use the client schema and action union
in both `ApiEffect<Paths, RootAction>` and `createApiEffector<Paths, RootAction>(api)`.
Narrow a runtime-selected operation before calling the factory.

Request failures skip mapping. Mapper throws/rejections become contract failures;
onError receives `[defaultError]` when the failure has no mapped errors and can
return an action that leaves loading and displays the error. No HTTP status is
invented and mapErrors is not called again. Mapping still runs without onSuccess.
Without onError a failure reaches the store reporter. Callback/dispatch errors
propagate unchanged. Cancellation during mapping adds no extra protocol;
mapper exceptions are contract failures.

See the [working operation](https://github.com/antonsmolko/gost-kit/blob/main/examples/functional-core/src/features/user/data/api/load-user.ts)
and [mapper](https://github.com/antonsmolko/gost-kit/blob/main/examples/functional-core/src/features/user/data/mappers/map-user.ts)
for a complete application example.

### Validate a response before mapping

Use a response pipeline when an operation must report detailed validation
errors. For example, using `Paths` from above:

```ts
import { appError, define, guard, responsePipeline } from '@gost-kit/common';

const loadValidatedUser = define.operation<Paths>()({
  method: 'get',
  url: '/users/{id}',
  response: responsePipeline
    .validate((value) => {
      if (
        guard.record(value) &&
        guard.number(value.id) &&
        guard.string(value.full_name)
      ) {
        return [];
      }

      return [appError({ code: 'INVALID_USER', message: 'Invalid user data' })];
    })
    .map((dto) => {
      return { id: dto.id, name: dto.full_name };
    }),
});
```

The validator receives `unknown` and returns `AppError[]` synchronously.
An empty array passes the original DTO to the mapper. A nonempty array reaches
`onError(errors, failure)` with `kind: 'contract'` and skips mapping and success.
Omit `.map(...)` to validate and pass the original DTO to `onSuccess`.
An exception in either stage uses the existing contract failure and default
error path. The mapper's awaited output determines the `onSuccess` argument.

Set `response` to `responsePipeline.validate(validator).map(mapper)`,
`responsePipeline.validate(validator)`, or `responsePipeline.map(mapper)`.
Omit `response` to pass the DTO through. To migrate a standalone
`mapResponse: mapper`, use `response: responsePipeline.map(mapper)`.

The pipeline runs in the effect after a successful request. HTTP and transport
failures pass straight to the effect's error path. Direct `api.request()`
returns the DTO.

## Migrating dispatch calls

Replace `dispatch({ scope: 'users', type: 'SetPageAction', page: 2 })` with
`dispatch('users/SetPageAction', { page: 2 })`. Declare the action as
`{ type: 'SetPageAction'; payload: { page: number } }` and read
`action.payload.page` in its reducer. Root calls use `root/ActionType`.
Actions without data use a path only. API callbacks also put data in payload.
The previous object call with separate scope/type fields is removed.

### Shared request header configuration

Declare headers supplied by the client and the environment once:

```ts
const config = define.config<Paths>()({
  headers: { 'X-ASC-CSRF': '1' },
  environmentHeaders: { post: ['Origin'] },
});
type AppPaths = ApiPaths<typeof config>;

const api = createApiClient(config, { baseUrl: '/api' });
const logout = define.operation<AppPaths>()({
  method: 'post',
  url: '/auth/logout',
});
```

Import `define`, `createApiClient` and `type ApiPaths` from `@gost-kit/common`.
Use `AppPaths` in `ApiEffect<AppPaths, RootAction>` and
`createApiEffector<AppPaths, RootAction>(api)`. Direct requests and effects may omit
configured headers while other required headers, body and path parameters remain
required. Configuration header names are matched to schema keys case-insensitively. Explicit
request header keys retain the schema spelling. Configured values must
satisfy the schema's header type.

`environmentHeaders` declares a guarantee made by the application environment.
The client does not set these headers. Declare `Origin` only for methods and
transports where the browser provides it. Clients created with the original
`createApiClient<Paths>(options)` retain the schema's original requirements.

### Update a prepared request

Use `onRequest` for values computed immediately before sending:

```ts
const api = createApiClient(config, {
  baseUrl: '/api',
  onRequest: ({ request }) => {
    request.headers.set('X-Request-Id', crypto.randomUUID());
  },
});
```

The synchronous hook receives the serialized `Request`, including its URL, body,
signal and merged headers, before the selected fetch transport runs. It applies
only to its client, including requests using a per-request fetch override. It can
mutate headers but does not return a replacement request. Async hooks are not
supported. The same option is available in `createApiClient<Paths>(options)`.

If the hook throws, transport is skipped. The exception follows the existing
request error normalization and is observed by `onFailure`. For example, an
ordinary `Error` becomes a `network` failure; an aborted signal still takes
precedence. No separate hook failure kind is introduced. Existing HTTP failure
handling remains unchanged. Fixed headers belong in the client configuration.

### Navigation effects

`NavigateEffect<TTarget>` supports two navigation modes. The default `router`
mode accepts a typed route name and calls `router.push` or `router.replace`.
The explicit `document` mode loads a path or URL through `location.assign` or
`location.replace`. In both modes, `replace` defaults to false.

```ts
import {
  createNavigationAdapter,
  createAppEffector,
  type NavigateEffect,
} from '@gost-kit/common';
import { push, replace } from 'svelte-spa-router';

const routes = {
  login: { path: '/login' },
  staff: { path: '/staff' },
} as const;
type NavigationEffect = NavigateEffect<keyof typeof routes>;

const routerAdapter = createNavigationAdapter({
  routes,
  router: { push, replace },
  location: window.location,
  allowedDocumentUrls: [
    '/api/auth/login',
    'https://accounts.example.com/login',
  ],
});
// AppPaths and RootAction are the application's API schema and action union.
const appEffector = createAppEffector<
  AppPaths,
  RootAction,
  keyof typeof routes
>({
  api,
  navigation: routerAdapter,
});

const showLogin: NavigationEffect = {
  type: 'NavigateEffect',
  target: 'login',
};
const beginAuthentication: NavigationEffect = {
  type: 'NavigateEffect',
  target: '/api/auth/login',
  mode: 'document',
};
```

See the [svelte-spa-router navigation API](https://svelte-spa-router.italypaleale.me/docs/navigation)
for its `push` and `replace` functions. Common receives these functions and the
location object explicitly; it never reads `window` or imports the router.

Pass the existing application route registry directly. Each entry must have a
`path`; additional fields such as `component` and `middleware` belong to the
application router. The adapter copies route names and paths at creation.
Unknown route names are rejected when executing a router-mode effect.

`allowedDocumentUrls` is application-owned configuration: supply valid paths or
absolute HTTP(S) URLs. The adapter resolves these entries without additional
validation; malformed entries may throw during creation. HTTP(S) validation and
allowlist enforcement run for each document-mode effect. Both the list
and each document target are resolved against the application's `location.origin`
and compared as complete, normalized URLs, including query and fragment.
Consequently, allowing `/api/auth/login` does not allow that path on another
origin, different query parameters, or other paths. An omitted or empty list
blocks every document transition, including same-origin endpoints. There are no
wildcards or relaxed matching options. Non-HTTP(S) URLs are rejected through
`guard.httpURL`. The allowlist and base origin are captured at creation.

The effector awaits navigation and uses the existing store effect-error reporter.
It does not follow or validate HTTP redirects sent by an allowed endpoint; those
redirects must be controlled by the server.

### Navigation from UI components

Add `AppAction<RouteName>` to your scope map and register `appReducer` under
the same namespace. The handler preserves the root state and returns one
`NavigateEffect` for the navigation adapter above. No `state.app` is required.

```ts
import {
  appReducer,
  reducing,
  type AppAction,
  type Dispatch,
  type AppEffect,
  type ScopedActions,
} from '@gost-kit/common';

type RouteName = keyof typeof routes;
type RootAction = ScopedActions<{ app: AppAction<RouteName> }>;
const reducer = reducing<
  RootState,
  RootAction,
  AppEffect<Paths, RootAction, RouteName>
>({
  app: appReducer,
});

const openStaff = (dispatch: Dispatch<RootAction>) => {
  return dispatch('app/NavigateAction', { target: 'staff' });
};
```

`NavigateAction<RouteName>` carries `NavigationParams<RouteName>` in its payload.
Use `{ mode: 'document', target: '/api/auth/login', replace: true }` to load
an allowed document. The adapter still checks `allowedDocumentUrls`.
Business reducers can return `NavigateEffect` directly.

### Application effects

`AppEffect<Paths, RootAction, NavigationTarget>` combines `ApiEffect`,
`DispatchActionEffect`, `NavigateEffect`, `ResetEffect`, `DestroyEffect` and `ShowAlertEffect`. `createAppEffector` provides their
handler table through one connection point:

```ts
const appHandlers = createAppEffector<
  AppPaths,
  RootAction,
  keyof typeof routes
>({
  api,
  navigation: routerAdapter,
  showAlert: ({ type, message }) => {
    toast[type](message);
  },
});
const effector = effecting(appHandlers);
```

Here `toast` is the application's notification service. A reducer can use
`createErrorAlertEffect` for a system failure and keep field errors in the form.

```ts
import { createErrorAlertEffect } from '@gost-kit/common';

const alert = createErrorAlertEffect('Could not load user');
```

`createSuccessAlertEffect`, `createWarningAlertEffect` and `createInfoAlertEffect`
also take a message and return a `ShowAlertEffect`. You can still construct the
effect by hand.

Each execution calls `showAlert` once and awaits its result. The adapter receives
a type (`success`, `error`, `warning` or `info`) and a message. Without an adapter
the effect does nothing. Adapter failures follow the store's effect error path.
Rendering a component does not execute effects.

Compose application-specific handlers with `effecting(appHandlers, customHandlers)`.
`DispatchActionEffect<RootAction>` contains a typed dispatch object in `action` and
awaits its dispatch. It preserves the existing dispatch and error-reporting
semantics.

Both `api` and `navigation` are required. All app effect variants are present in
`AppEffect`; the navigation target type controls the registered route names.
The navigation adapter determines route resolution and document URL permissions;
the app effector only delegates execution.

### Show identical alerts once while visible

Create one adapter per application and pass it as `showAlert` to
`createAppEffector`. Wire every way the UI can close a notification to
`onClose`, including programmatic dismissal. For a toast service with dismissal
and expiry callbacks, use the same function for both.

```ts
import { createAlertAdapter, createAppEffector } from '@gost-kit/common';

const showAlert = createAlertAdapter(({ type, message }, onClose) => {
  toast[type](message, {
    onDismiss: onClose,
    onAutoClose: onClose,
  });
});

const handlers = createAppEffector<AppPaths, RootAction, keyof typeof routes>({
  api,
  navigation: routerAdapter,
  showAlert,
});
```

For example, a protected page checks the session and the login page checks
again after a redirect. If both requests fail, each reducer can return
`createErrorAlertEffect('Session check failed')`. Both failures are processed.
While the first toast is visible, the second effect skips the UI call and
leaves the original timer running.

The adapter uses the exact type and message as a private key. Different types
or messages show independently. Calling `onClose` releases the key so the next
failure can show again. Returning from the display callback alone keeps the
key active. If the callback throws or rejects, the adapter releases the key
and propagates the error.

### Shared API failure actions

An application can handle session expiry in one place while keeping one API
client. Operations accept optional `auth` metadata; common does not interpret it
or send it as a request option or header. The application decides what an omitted
value means. For example, mark the initial session check with `auth: false`.

```ts
import type { ApiFailureHandler, AppError } from '@gost-kit/common';

type RootAction =
  | { scope: 'auth'; type: 'SessionExpired' }
  | { scope: 'staff'; type: 'ReceiveStaffError'; payload: AppError[] };

const authFailureHandler: ApiFailureHandler<RootAction> = ({
  operation,
  failure,
}) => {
  if (
    operation.auth !== false &&
    failure.kind === 'http' &&
    failure.status === 401 &&
    failure.errors.some((error) => {
      return error.code === 'invalid_session';
    })
  ) {
    return { action: 'auth/SessionExpired' };
  }

  return undefined;
};

const appHandlers = createAppEffector<
  AppPaths,
  RootAction,
  keyof typeof routes
>({
  api,
  navigation: routerAdapter,
  onApiFailure: authFailureHandler,
});
```

Configure the client's `mapErrors` to normalize server error codes into
`AppError[]`. The feature reducer handles `SessionExpired`, clears the user and
returns a `NavigateEffect`; common contains no session or redirect policy.

`onApiFailure({ operation, failure })` runs once after request normalization and
response validation/mapping fail. It returns a typed dispatch object or
`undefined`, synchronously. The effector awaits that action's dispatch, then
delivers the original failure to the operation's `onError`, with the existing
`defaultError` fallback. Without `onError`, it still throws the original failure
after the shared action. The hook runs for all failures, including `auth: false`,
network, abort and contract failures; filter them in the application policy.
It does not run on success or for direct `api.request` calls.

Treat `operation` and `failure`, including `failure.errors`, as read-only. The
failure is the same instance later passed to the operation's `onError`, and
request failures have already been observed by the client's `onFailure`.
JavaScript consumers must also return an action or `undefined` synchronously;
async handlers and Promise results are unsupported, not awaited or unwrapped.

Avoid recursive failure policies: the action returned by this hook must not
start another API operation that matches the same policy on failure. For example,
`SessionExpired` should clear local session state and navigate rather than call
logout or refresh again. If a separate recovery request is needed, explicitly
exclude it in the application policy (for example with `auth: false`). Common
does not suppress reentrant hooks; a global busy flag would also suppress
unrelated concurrent failures.

The lower-level API supports the same option through
`createApiEffector<Paths, RootAction>(api, { onApiFailure })`.
The client's existing `onFailure` observer remains unchanged and cannot dispatch
a returned action; it also runs before the response pipeline. Do not register
the same session action in both hooks. Exceptions from the hook or its returned
action's dispatch interrupt effect execution: the local `onError` is not called.
The store's existing effect-error reporter receives an Error with an
`[api/effector] [onApiFailure]` prefix and `cause: { error, failure }`, preserving
both the thrown exception and the original API failure, including failures from
response validation/mapping. Store lifetime checks run before these effect callbacks and again after the shared action settles.

### Error logging

`logger.error(message, context)` writes to `console.error`. String messages use
a built-in red style and preserve console
placeholders as literal message text. Passing an `Error` writes the original
object directly, retaining its stack and cause. Optional context is passed
without copying and is omitted when not supplied.

### Reporting an operation failure

A redirect can fail while building the path or inside a third-party router.
When one `catch` handles both, pass the cause and the known route name.
Keep the destination URL out of the message and metadata because it can contain tokens.

```ts
import { reportError } from '@gost-kit/common';

const redirectToUser = async (
  resolveUserPath: () => string,
  replace: (path: string) => Promise<void>,
) => {
  try {
    const destination = resolveUserPath();

    await replace(destination);
  } catch (cause) {
    reportError({
      module: 'routing/create-router-conditions',
      message: 'Failed to redirect',
      cause,
      metadata: { route: 'user' },
    });
  }
};
```

If `resolveUserPath` calls `throwError` with a diagnostic message, one call
to `console.error` carries both errors and their native stacks. The console
controls the presentation. For example, expanding the cause can show

```text
Error: [routing/create-router-conditions] Failed to redirect
  Caused by: Error: [routing/resolve-route-path] Invalid parameter "id"
```

If the third-party `replace` throws an ordinary Error, the same handler logs
`[routing/create-router-conditions] Failed to redirect` and
`{ route: 'user', cause: 'Error' }`.

`reportError` calls `logger.error` once. The required fields are `module` and
`message`. The optional fields are `stage`, `cause`, `metadata` and `preserveCause`.

| preserveCause | Behavior for a supplied cause                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| omitted       | Preserve chains created entirely by this package instance using `throwError` or `throwTypeError`. Other causes use categories. |
| false         | Use categories for diagnostics from either helper.                                                                             |
| true          | Preserve any local Error and its entire chain. Review all nested values first.                                                 |

With no cause, the logger receives the formatted message and optional metadata.
In category mode, TypeError and URIError have distinct labels, other Errors use
`Error`, and arbitrary values including null use `unknown`. The category replaces
any `metadata.cause` field. Inputs remain unchanged.

**Migration from 0.11.0.** Review existing `throwError` messages and stacks
before upgrading. They may now reach the console. Use `preserveCause: false`
where the original diagnostics cannot be shared. A cause from another copy
of the package or a chain containing an HTTP response falls back to categories.
The library tracks the original links and messages, but does not redact data.
Keep secrets out of diagnostic text, stacks and metadata. Do not attach request
objects or additional properties to errors intended for logging.

After installing a release containing this helper, replace the local
`reportError` and `ReportErrorParams` copies with imports from `@gost-kit/common`.
Consumers can then remove factory/bootstrap parameters used only to forward this
helper. Keep application-specific `reportStoreError` and monitoring policies in
the application; store `onError` defaults and dispatch behavior are unchanged.

#### Preserving a diagnostic error

For an exception caught from a third-party router or HTTP client, keep the default. A URL may contain tokens and a nested cause may
include a response body.

Use `preserveCause: true` only when the application has checked the entire
diagnostic chain, including custom fields, messages and stacks.

```ts
import { reportError } from '@gost-kit/common';

const cause = new Error('[routing/resolve-route-path] Invalid parameter "id"');

reportError({
  module: 'routing/create-router-conditions',
  message: 'Failed to redirect',
  cause,
  preserveCause: true,
  metadata: { route: 'user' },
});
```

Only the boolean `true` enables this option. JavaScript values such as `"true"`
and `1` use categories.

With this option, a cause that passes `instanceof Error` in the current realm
is preserved as `error.cause` on a new Error with the formatted operation
message and its own stack. Metadata passes through unchanged, including any
`metadata.cause` field. The console can access the entire chain without redaction.

An Error passed directly from another JavaScript realm, such as an iframe,
can fail this check. Even with `preserveCause: true`, the logger then receives
the operation message and `{ cause: 'unknown' }` alongside any selected metadata.
The original error and its stack are omitted. Other values that fail the check
also use categories.
An absent cause still produces a message with optional metadata. Neither mode
changes store reporting or installs an application error handler.

### Log message formatting

`formatLog` builds a message independently of the log level or output:

```ts
import { formatLog, logger } from '@gost-kit/common';

const message = formatLog({
  module: 'auth',
  stage: 'login',
  message: 'Session restored',
});
// [auth] [login] Session restored
logger.info(message);
```

`module` and `message` are required. Supply a nonempty module name; the formatter
preserves it as given, including an explicit empty `[]` label for an empty name. An omitted or empty `stage` produces
`[module] message`. Message text is preserved, including console placeholders
and line breaks. Pass diagnostic data separately to the logger. Formatting
performs no output or sensitive-data masking.

`throwError({ module, stage, message, cause? })` throws a standard `Error` whose
message is built with `formatLog`. The optional `cause` retains the original
exception. Use `throwTypeError` with the same arguments to throw a native
`TypeError` for invalid input. Both helpers leave logging to the caller.
Store failures follow the configured `onError` reporting path.
