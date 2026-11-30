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

A guard checks the condition it names. Collection guards do not validate their
elements; validate the full contract before using external data. `guard.number`
excludes NaN and Infinity. `safeRun.sync` and `safeRun.async` preserve thrown
Error instances and wrap other values in Error with the original value as cause.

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

Types limit partial reset to fixed record roots with independent scopes.
Primitive/array/function/union roots support full reset; unions inside scopes
are allowed. Runtime checks cannot recover erased TypeScript unions. Non-array
excluded values report TypeError before the factory/state callbacks run.

Reset failures go to onError as `{ kind: 'reset', error }`, without an action,
and do not throw outward. Factory/read/validation failures occur before writing;
a write adapter can already have side effects when it throws. Without onError,
the console reporter is used. Narrow StoreError by kind before accessing action
or effect. Reset does not cancel requests or suppress late dispatches.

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

- JSON null is preserved; 204 and HEAD produce undefined. Other successful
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

### Headers provided by the client and browser

The direct factory call, `createApiClient<Paths>(options)`, keeps all required
OpenAPI parameters. Use the two-stage call to infer which headers your client
provides. In this example the generated logout operation requires `Origin`,
`X-ASC-CSRF`, and an empty JSON object.

```ts
import {
  createApiClient,
  createApiEffectFor,
  defineApiOperation,
  type ApiClientPaths,
} from '@gost-kit/common';

const api = createApiClient<Paths>()({
  baseUrl: `${location.origin}/api`,
  browser: true,
  headers: { 'X-ASC-CSRF': '1' },
});
type ClientPaths = ApiClientPaths<typeof api>;
const createApiEffect = createApiEffectFor<ClientPaths, RootAction>();

const logout = defineApiOperation<ClientPaths>()({
  method: 'post',
  url: '/auth/logout',
});

// Call directly:
await api.request('post', '/auth/logout', { body: {} });

// Or describe the same request in a reducer:
const logoutEffect = createApiEffect(logout, {
  body: {},
  defaultError: {
    code: 'LOGOUT_FAILED',
    message: 'Could not log out',
    path: [],
  },
  onSuccess: () => {
    return { action: 'root/LogoutSucceeded' };
  },
});
```

Use `browser: true` for a browser transport that supplies `Origin` on non-GET,
non-HEAD requests. The library delegates that header to the browser. This policy
assumes a request mode that supports the headers required by your API. Fixed
headers apply to requests from this client. The inferred call matches known
headers case-insensitively and checks that their scalar values fit the schema.
Required path, query and body fields and any remaining required headers still
come from OpenAPI. An operation that requires `Idempotency-Key` still needs it
in `params.header`. Request-level header overrides must preserve the headers
required by that operation.

Use the same inferred `ClientPaths` for operations, the bound effect factory and
`createApiEffector<ClientPaths, RootAction>(api)`. The generated `Paths` remain
the input to the client factory. Each client owns its fixed headers.

## API operations and effects

Define an operation in the data/API layer, then bind its result to actions.
Using Paths and api from the previous example:

```ts
import {
  createApiEffectFor,
  createApiEffector,
  defineApiOperation,
  effecting,
  type AppEffect,
  type AppError,
  type Effector,
} from '@gost-kit/common';

const loadUser = defineApiOperation<Paths>()({
  method: 'get',
  url: '/users/{id}',
  mapResponse: (dto) => {
    return { id: String(dto.id), name: dto.full_name };
  },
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
const createApiEffect = createApiEffectFor<Paths, Action>();
type Effect = AppEffect;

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
The effect holds type ApiEffect, the operation identity, method/url, options and
callbacks. Effect metadata is removed before the handler calls api.request;
the transport receives only the method, URL and request options. Reducer tests
can assert type, operation and payload. Method/url belong to the operation;
data/API modules do not import feature actions.

mapResponse receives the schema DTO; its return type (Awaited for async mapping)
determines onSuccess data. Without a mapper the operation uses identity. JSON
null and 204/HEAD undefined reach the mapper unchanged. Direct api.request still
returns DTOs. Mappers are application code, not automatic runtime validators.

The application factory checks each operation's schema and the action returned
by each callback. Configure it once and use it in reducers. Keep `AppEffect`
in the root effect union. New operations need only a definition and a call to
the factory where the reducer needs them.

To migrate from a root operation union, remove that union, use `AppEffect` in
the root type, and pass only the schema and action union to the API effector.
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
import {
  appError,
  defineApiOperation,
  guard,
  responsePipeline,
} from '@gost-kit/common';

const loadValidatedUser = defineApiOperation<Paths>()({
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

Set either `response` or `mapResponse` on an operation. The pipeline runs in
the effect after a successful request. HTTP and transport failures pass
straight to the effect's error path. Direct `api.request()` returns the DTO.

## Migrating dispatch calls

Replace `dispatch({ scope: 'users', type: 'SetPageAction', page: 2 })` with
`dispatch('users/SetPageAction', { page: 2 })`. Declare the action as
`{ type: 'SetPageAction'; payload: { page: number } }` and read
`action.payload.page` in its reducer. Root calls use `root/ActionType`.
Actions without data use a path only. API callbacks also put data in payload.
The previous object call with separate scope/type fields is removed.
