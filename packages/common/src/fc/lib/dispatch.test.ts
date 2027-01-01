import { expect, test, vi } from 'vitest';
import { createDispatch } from './dispatch';
import { createStoreRuntime } from './create-store-runtime';
import { createReset } from './create-reset';
import { reducing } from './reducing';
import type { StoreConfig } from '../types/store-config';
import type { Store } from '../types/store';
import type { Trigger } from '../types/trigger';
import type { DispatchConfig } from '../types/dispatch-config';
import type { Commit } from '../types/commit';
import type { StoreError } from '../types/store-error';
import type { ScopedActions } from '../types/scoped-actions';

const createTestStore = <
  TState,
  TAction extends Trigger,
  TEffect extends Trigger,
>(
  config: StoreConfig<TState, TAction, TEffect>,
): Store<TState, TAction> => {
  const { initState, onError, ...handlers } = config;
  let state = initState();

  const readState = () => {
    return state;
  };
  const writeState = (next: TState) => {
    state = next;
  };
  const runtime = createStoreRuntime<TState, TAction, TEffect>(
    {
      ...handlers,
      readState,
      writeState,
      onError,
    },
    createReset<TState>({
      initState,
      readState,
      writeState,
      onError,
    }),
  );

  return {
    get state() {
      return state;
    },
    dispatch: runtime.dispatch,
    reset: runtime.reset,
    destroy: runtime.destroy,
  };
};

type Action = { type: 'RunAction' };
type Effect = { type: 'WorkEffect'; id: number };
type TestDispatchConfig = DispatchConfig<number, Action, Effect>;

test('does not call callbacks when creating dispatch', () => {
  const config: TestDispatchConfig = {
    readState: vi.fn(() => {
      return 0;
    }),
    writeState: vi.fn(),
    reducer: vi.fn(() => {
      return {
        state: 1,
        effects: [],
      };
    }),
    effector: vi.fn(async () => {}),
    onError: vi.fn(),
  };

  createDispatch(config);

  expect(config.readState).not.toHaveBeenCalled();

  expect(config.reducer).not.toHaveBeenCalled();

  expect(config.writeState).not.toHaveBeenCalled();

  expect(config.effector).not.toHaveBeenCalled();

  expect(config.onError).not.toHaveBeenCalled();
});

test('each dispatch reads the current state and builds the action from its path and payload', async () => {
  type State = { count: number };
  type AddAction = { type: 'AddAction'; payload: { amount: number } };

  const initial: State = { count: 0 };
  const external: State = { count: 40 };
  const firstAction: AddAction & { scope: 'root' } = {
    scope: 'root',
    type: 'AddAction',
    payload: { amount: 3 },
  };
  const secondAction: AddAction & { scope: 'root' } = {
    scope: 'root',
    type: 'AddAction',
    payload: { amount: 2 },
  };
  let state = initial;
  const readState = vi.fn(() => {
    return state;
  });
  const writeState = vi.fn((next: State) => {
    state = next;
  });
  const reducer = vi.fn((current: State, action: AddAction) => {
    return {
      state: { count: current.count + action.payload.amount },
      effects: [],
    };
  });
  const dispatch = createDispatch<State, AddAction, never>({
    readState,
    writeState,
    reducer,
    effector: async () => {},
  });

  await dispatch('root/AddAction', firstAction.payload);

  expect(state).toEqual({ count: 3 });

  state = external;

  await dispatch('root/AddAction', secondAction.payload);

  expect(state).toEqual({ count: 42 });

  expect(readState).toHaveBeenCalledTimes(2);

  expect(reducer).toHaveBeenCalledTimes(2);

  expect(reducer.mock.calls[0][0]).toBe(initial);

  expect(reducer.mock.calls[0][1]).toEqual(firstAction);

  expect(reducer.mock.calls[1][0]).toBe(external);

  expect(reducer.mock.calls[1][1]).toEqual(secondAction);

  expect(writeState).toHaveBeenCalledTimes(2);

  expect(writeState).toHaveBeenNthCalledWith(1, { count: 3 });

  expect(writeState).toHaveBeenNthCalledWith(2, { count: 42 });
});

test('reads state, runs the reducer and writes the commit synchronously before effects', async () => {
  let state = 0;
  const steps: string[] = [];
  const effectStates: number[] = [];
  const dispatch = createDispatch<number, Action, Effect>({
    readState: () => {
      steps.push('read');

      return state;
    },
    reducer: () => {
      steps.push('reducer');

      return {
        state: 7,
        effects: [
          {
            type: 'WorkEffect',
            id: 0,
          },
        ],
      };
    },
    writeState: (next) => {
      steps.push('write');

      state = next;
    },
    effector: async () => {
      steps.push('effect');

      effectStates.push(state);
    },
  });

  const pending = dispatch('root/RunAction');

  expect(state).toBe(7);

  expect(steps).toEqual(['read', 'reducer', 'write', 'effect']);

  expect(effectStates).toEqual([7]);

  await expect(pending).resolves.toBeUndefined();
});

test('accepts a synchronous onError in dispatch config', async () => {
  const failure = new Error('Reducer failed');
  const reported: StoreError<Action, never>[] = [];
  const config: DispatchConfig<number, Action, never> = {
    readState: () => {
      return 0;
    },
    writeState: () => {},
    reducer: () => {
      throw failure;
    },
    effector: async () => {},
    onError: (error) => {
      reported.push(error);
    },
  };
  const dispatch = createDispatch(config);
  const action: Action & { scope: 'root' } = {
    scope: 'root',
    type: 'RunAction',
  };

  const pending = dispatch('root/RunAction');

  expect(reported).toEqual([
    {
      kind: 'reducer',
      action,
      error: failure,
    },
  ]);

  await expect(pending).resolves.toBeUndefined();
});

test('dispatch routes root paths independently of optional scope in source types', async () => {
  const received: Action[] = [];
  const root = createTestStore<number, Action, never>({
    initState: () => {
      return 0;
    },
    reducer: (state, action) => {
      received.push(action);

      return {
        state: state + 1,
        effects: [],
      };
    },
    effector: async () => {},
  });

  await root.dispatch('root/RunAction');

  expect(root.state).toBe(1);

  expect(received).toEqual([
    {
      scope: 'root',
      type: 'RunAction',
    },
  ]);
});

test('dispatch commits before effects and awaits nested actions across namespaces', async () => {
  type State = { users: number; roles: string; message: string };
  type Action = ScopedActions<{
    users: { type: 'LoadAction'; payload: { page: number } };
    roles: { type: 'LoadAction'; payload: { roleId: string } };
    root: { type: 'LoadAction'; payload: { reason: string } };
  }>;
  type Effect = { type: 'NextEffect'; target: 'roles' | 'root' };

  const firstRequest = Promise.withResolvers<void>();
  const lastRequest = Promise.withResolvers<void>();
  const rootEffectStarted = Promise.withResolvers<void>();
  const root = createTestStore<State, Action, Effect>({
    initState: () => {
      return {
        users: 0,
        roles: '',
        message: '',
      };
    },
    reducer: reducing({
      users: {
        LoadAction: ({ state, action }) => {
          return {
            state: {
              ...state,
              users: action.payload.page,
            },
            effects: {
              type: 'NextEffect',
              target: 'roles',
            },
          };
        },
      },
      roles: {
        LoadAction: ({ state, action }) => {
          return {
            state: {
              ...state,
              roles: action.payload.roleId,
            },
            effects: {
              type: 'NextEffect',
              target: 'root',
            },
          };
        },
      },
      root: {
        LoadAction: ({ state, action }) => {
          return {
            state: {
              ...state,
              message: action.payload.reason,
            },
          };
        },
      },
    }),
    effector: async (effect, dispatch) => {
      if (effect.target === 'roles') {
        expect(root.state.users).toBe(7);

        await firstRequest.promise;

        await dispatch('roles/LoadAction', { roleId: 'admin' });
      } else {
        expect(root.state.roles).toBe('admin');

        rootEffectStarted.resolve();

        await lastRequest.promise;

        await dispatch('root/LoadAction', { reason: 'ready' });
      }
    },
  });
  let completed = false;
  const pending = root.dispatch('users/LoadAction', { page: 7 }).then(() => {
    completed = true;
  });

  expect(root.state).toEqual({
    users: 7,
    roles: '',
    message: '',
  });

  firstRequest.resolve();

  await rootEffectStarted.promise;

  expect(root.state).toEqual({
    users: 7,
    roles: 'admin',
    message: '',
  });

  expect(completed).toBe(false);

  lastRequest.resolve();

  await pending;

  expect(root.state).toEqual({
    users: 7,
    roles: 'admin',
    message: 'ready',
  });

  expect(completed).toBe(true);
});

test('scoped reducer and effect failures retain the original action and effect context', async () => {
  type Action = ScopedActions<{
    users: { type: 'LoadAction'; payload: { page: number } };
    roles: { type: 'LoadAction'; payload: { roleId: string } };
  }>;

  const reducerFailure = new Error('Users reducer failed');
  const effectFailure = new Error('Roles effect failed');
  const effect: Effect = {
    type: 'WorkEffect',
    id: 7,
  };
  const reported: StoreError<Action, Effect>[] = [];
  const root = createTestStore<number, Action, Effect>({
    initState: () => {
      return 0;
    },
    reducer: reducing({
      users: {
        LoadAction: () => {
          throw reducerFailure;
        },
      },
      roles: {
        LoadAction: ({ action }) => {
          return {
            state: action.payload.roleId.length,
            effects: effect,
          };
        },
      },
    }),
    effector: async () => {
      throw effectFailure;
    },
    onError: (failure) => {
      reported.push(failure);
    },
  });
  const users: Action = {
    scope: 'users',
    type: 'LoadAction',
    payload: { page: 7 },
  };
  const roles: Action = {
    scope: 'roles',
    type: 'LoadAction',
    payload: { roleId: 'admin' },
  };

  await expect(
    root.dispatch('users/LoadAction', users.payload),
  ).resolves.toBeUndefined();

  expect(root.state).toBe(0);

  await expect(
    root.dispatch('roles/LoadAction', roles.payload),
  ).resolves.toBeUndefined();

  expect(root.state).toBe(5);

  expect(reported).toEqual([
    {
      kind: 'reducer',
      action: users,
      error: reducerFailure,
    },
    {
      kind: 'effect',
      action: roles,
      effect,
      error: effectFailure,
    },
  ]);

  if (reported[0].kind === 'reducer') {
    expect(reported[0].action).toEqual(users);
  }

  if (reported[1].kind === 'effect') {
    expect(reported[1].action).toEqual(roles);

    expect(reported[1].effect).toBe(effect);
  }
});

test('a readState failure is reported before reducer, writeState or effects run', async () => {
  const failure = new Error('Cannot read state');
  const onError = vi.fn<NonNullable<TestDispatchConfig['onError']>>();
  const reducer = vi.fn<TestDispatchConfig['reducer']>(() => {
    return {
      state: 1,
      effects: [
        {
          type: 'WorkEffect',
          id: 0,
        },
      ],
    };
  });
  const writeState = vi.fn<TestDispatchConfig['writeState']>();
  const effector = vi.fn<TestDispatchConfig['effector']>(async () => {});
  const dispatch = createDispatch<number, Action, Effect>({
    readState: () => {
      throw failure;
    },
    reducer,
    writeState,
    effector,
    onError,
  });
  const action: Action & { scope: 'root' } = {
    scope: 'root',
    type: 'RunAction',
  };

  await expect(dispatch('root/RunAction')).resolves.toBeUndefined();

  expect(onError).toHaveBeenCalledExactlyOnceWith({
    kind: 'readState',
    action,
    error: failure,
  });

  expect(reducer).not.toHaveBeenCalled();

  expect(writeState).not.toHaveBeenCalled();

  expect(effector).not.toHaveBeenCalled();
});

test('a writeState failure is reported after reducer and prevents effects', async () => {
  const failure = new Error('Cannot write state');
  const onError = vi.fn<NonNullable<TestDispatchConfig['onError']>>();
  const reducer = vi.fn<TestDispatchConfig['reducer']>(() => {
    return {
      state: 1,
      effects: [
        {
          type: 'WorkEffect',
          id: 0,
        },
      ],
    };
  });
  const writeState = vi.fn<TestDispatchConfig['writeState']>(() => {
    throw failure;
  });
  const effector = vi.fn<TestDispatchConfig['effector']>(async () => {});
  const dispatch = createDispatch<number, Action, Effect>({
    readState: () => {
      return 0;
    },
    reducer,
    writeState,
    effector,
    onError,
  });
  const action: Action & { scope: 'root' } = {
    scope: 'root',
    type: 'RunAction',
  };

  await expect(dispatch('root/RunAction')).resolves.toBeUndefined();

  expect(onError).toHaveBeenCalledExactlyOnceWith({
    kind: 'writeState',
    action,
    error: failure,
  });

  expect(reducer).toHaveBeenCalledExactlyOnceWith(0, action);

  expect(writeState).toHaveBeenCalledExactlyOnceWith(1);

  expect(effector).not.toHaveBeenCalled();
});

test('effects start in parallel after state commit and dispatch waits for all', async () => {
  const requests = [
    Promise.withResolvers<void>(),
    Promise.withResolvers<void>(),
  ];
  const started: number[] = [];
  const root = createTestStore<{ count: number }, Action, Effect>({
    initState: () => {
      return { count: 0 };
    },
    reducer: () => {
      return {
        state: { count: 1 },
        effects: [
          {
            type: 'WorkEffect',
            id: 0,
          },
          {
            type: 'WorkEffect',
            id: 1,
          },
        ],
      };
    },
    effector: async (effect) => {
      expect(root.state.count).toBe(1);

      started.push(effect.id);

      await requests[effect.id].promise;
    },
  });
  let completed = false;
  const pending = root.dispatch('root/RunAction').then(() => {
    completed = true;
  });

  expect(started).toEqual([0, 1]);

  requests[1].resolve();

  await Promise.resolve();

  expect(completed).toBe(false);

  requests[0].resolve();

  await pending;

  expect(completed).toBe(true);
});

test('writes the complete state without merging and skips effects when the list is empty', async () => {
  type State = { count: number; previous?: boolean };

  let state: State = {
    count: 0,
    previous: true,
  };
  const next = { count: 2 };
  const writeState = vi.fn((value: State) => {
    state = value;
  });
  const effector = vi.fn<TestDispatchConfig['effector']>(async () => {});
  const onError =
    vi.fn<NonNullable<DispatchConfig<State, Action, Effect>['onError']>>();
  const dispatch = createDispatch<State, Action, Effect>({
    readState: () => {
      return state;
    },
    writeState,
    reducer: () => {
      return {
        state: next,
        effects: [],
      };
    },
    effector,
    onError,
  });

  await expect(dispatch('root/RunAction')).resolves.toBeUndefined();

  expect(writeState).toHaveBeenCalledExactlyOnceWith(next);

  expect(writeState.mock.calls[0][0]).toBe(next);

  expect(state).toBe(next);

  expect(state).not.toHaveProperty('previous');

  expect(effector).not.toHaveBeenCalled();

  expect(onError).not.toHaveBeenCalled();
});

test('a reducer exception is reported with the action and dispatch resolves', async () => {
  const reported: StoreError<Action, Effect>[] = [];
  const failure = new Error('Broken reducer');
  const root = createTestStore<null, Action, Effect>({
    initState: () => {
      return null;
    },
    reducer: () => {
      throw failure;
    },
    effector: async () => {},
    onError: (error) => {
      reported.push(error);
    },
  });

  await expect(root.dispatch('root/RunAction')).resolves.toBeUndefined();

  expect(root.state).toBeNull();

  expect(reported).toEqual([
    {
      kind: 'reducer',
      action: {
        scope: 'root',
        type: 'RunAction',
      },
      error: failure,
    },
  ]);
});

test('dispatch waits for another effect and its nested state update after a rejection', async () => {
  type BatchAction = Action | { type: 'DoneAction' };

  const requests = [
    Promise.withResolvers<void>(),
    Promise.withResolvers<void>(),
  ];
  const firstError = new Error('First effect failed');
  const reported: StoreError<BatchAction, Effect>[] = [];
  const root = createTestStore<{ count: number }, BatchAction, Effect>({
    initState: () => {
      return { count: 0 };
    },
    reducer: (_state, action) => {
      return action.type === 'DoneAction'
        ? {
            state: { count: 2 },
            effects: [],
          }
        : {
            state: { count: 1 },
            effects: [
              {
                type: 'WorkEffect',
                id: 0,
              },
              {
                type: 'WorkEffect',
                id: 1,
              },
            ],
          };
    },
    onError: (error) => {
      reported.push(error);
    },
    effector: async (effect, dispatch) => {
      await requests[effect.id].promise;

      if (effect.id === 1) {
        await dispatch('root/DoneAction');
      }
    },
  });
  let settled = false;
  let failure: unknown;
  const pending = root.dispatch('root/RunAction').then(
    () => {
      settled = true;
    },
    (error: unknown) => {
      settled = true;

      failure = error;
    },
  );

  requests[0].reject(firstError);

  // Drain the current promise jobs before checking that dispatch is still pending.
  await new Promise<void>((resolve) => {
    return setImmediate(resolve);
  });

  expect(settled).toBe(false);

  expect(root.state.count).toBe(1);

  expect(reported).toEqual([]);

  requests[1].resolve();

  await pending;

  expect(root.state.count).toBe(2);

  expect(failure).toBeUndefined();

  expect(reported).toEqual([
    {
      kind: 'effect',
      action: {
        scope: 'root',
        type: 'RunAction',
      },
      effect: {
        type: 'WorkEffect',
        id: 0,
      },
      error: firstError,
    },
  ]);
});

test('synchronous effect throws do not skip siblings and all failures are collected', async () => {
  const failures = [new Error('First'), new Error('Second')];
  const started: number[] = [];
  const reported: StoreError<Action, Effect>[] = [];
  const root = createTestStore<null, Action, Effect>({
    initState: () => {
      return null;
    },
    reducer: () => {
      return {
        state: null,
        effects: [
          {
            type: 'WorkEffect',
            id: 0,
          },
          {
            type: 'WorkEffect',
            id: 1,
          },
        ],
      };
    },
    onError: (error) => {
      reported.push(error);
    },
    effector: (effect) => {
      started.push(effect.id);

      if (effect.id === 0) {
        throw failures[0];
      }

      return Promise.reject(failures[1]);
    },
  });
  const failure: unknown = await root
    .dispatch('root/RunAction')
    .catch((error: unknown) => {
      return error;
    });

  expect(started).toEqual([0, 1]);

  expect(failure).toBeUndefined();

  expect(reported).toEqual(
    failures.map((error, id) => {
      return {
        kind: 'effect',
        action: {
          scope: 'root',
          type: 'RunAction',
        },
        effect: {
          type: 'WorkEffect',
          id,
        },
        error,
      };
    }),
  );
});

test('a nested reducer failure is reported once by the nested dispatch', async () => {
  type NestedAction = Action | { type: 'NestedAction' };

  const failure = new Error('Nested reducer failed');
  const reported: StoreError<NestedAction, Effect>[] = [];
  const root = createTestStore<{ count: number }, NestedAction, Effect>({
    initState: () => {
      return { count: 0 };
    },
    reducer: (_state, action) => {
      if (action.type === 'NestedAction') {
        throw failure;
      }

      return {
        state: { count: 1 },
        effects: [
          {
            type: 'WorkEffect',
            id: 0,
          },
        ],
      };
    },
    effector: async (_effect, dispatch) => {
      await dispatch('root/NestedAction');
    },
    onError: (error) => {
      reported.push(error);
    },
  });

  await expect(root.dispatch('root/RunAction')).resolves.toBeUndefined();

  expect(root.state.count).toBe(1);

  expect(reported).toEqual([
    {
      kind: 'reducer',
      action: {
        scope: 'root',
        type: 'NestedAction',
      },
      error: failure,
    },
  ]);
});

test('the default error handler logs context without rejecting dispatch', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const failure = new Error('Effect failed');

  try {
    const root = createTestStore<null, Action, Effect>({
      initState: () => {
        return null;
      },
      reducer: () => {
        return {
          state: null,
          effects: [
            {
              type: 'WorkEffect',
              id: 0,
            },
          ],
        };
      },
      effector: async () => {
        throw failure;
      },
    });

    await expect(root.dispatch('root/RunAction')).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledExactlyOnceWith({
      kind: 'effect',
      action: {
        scope: 'root',
        type: 'RunAction',
      },
      effect: {
        type: 'WorkEffect',
        id: 0,
      },
      error: failure,
    });
  } finally {
    log.mockRestore();
  }
});

test('a throwing error handler is logged by the fallback without rejecting dispatch', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const failure = new Error('Reducer failed');
  const reporterFailure = new Error('Reporter failed');
  const context = {
    kind: 'reducer',
    action: {
      scope: 'root',
      type: 'RunAction',
    },
    error: failure,
  };

  try {
    const root = createTestStore<null, Action, Effect>({
      initState: () => {
        return null;
      },
      reducer: () => {
        throw failure;
      },
      effector: async () => {},
      onError: () => {
        throw reporterFailure;
      },
    });

    await expect(root.dispatch('root/RunAction')).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledExactlyOnceWith('Error handler failed', {
      failure: context,
      error: reporterFailure,
    });
  } finally {
    log.mockRestore();
  }
});

test('invalid reducer output is caught inside dispatch as a reducer failure', async () => {
  const reported: StoreError<Action, Effect>[] = [];
  const root = createTestStore<null, Action, Effect>({
    initState: () => {
      return null;
    },
    reducer: () => {
      return {
        state: null,
        effects: undefined,
      } as unknown as Commit<null, Effect>;
    },
    effector: async () => {},
    onError: (error) => {
      reported.push(error);
    },
  });

  await expect(root.dispatch('root/RunAction')).resolves.toBeUndefined();

  expect(reported[0].kind).toBe('reducer');
});
