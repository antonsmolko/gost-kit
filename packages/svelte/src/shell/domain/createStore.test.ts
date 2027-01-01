import { flushSync } from 'svelte';
import type { PersistStorage, StoreConfig } from '@gost-kit/common';
import { describe, expect, test, vi } from 'vitest';
import { createStore } from './createStore.svelte';
import { observe } from './__tests__/observe.svelte';

type CounterState = { counter: number };
type CounterAction = { type: 'SetCounterAction'; payload: { counter: number } };

describe('createStore', () => {
  test('preserves initial state without adding deep reactivity', () => {
    const initial: CounterState = { counter: 0 };
    const store = createStore<CounterState, CounterAction, never>({
      initState: () => {
        return initial;
      },
      reducer: (state) => {
        return {
          state,
          effects: [],
        };
      },
      effector: async () => {},
    });

    expect(store.state).toBe(initial);

    expect(store.state.counter).toBe(0);
  });

  test('updates reactive consumers after dispatch', async () => {
    const store = createStore<CounterState, CounterAction, never>({
      initState: () => {
        return { counter: 0 };
      },
      reducer: (_state, action) => {
        return {
          state: { counter: action.payload.counter },
          effects: [],
        };
      },
      effector: async () => {},
    });
    const observed = observe(
      () => {
        return store.state;
      },
      (state) => {
        return state.counter;
      },
    );

    try {
      expect(observed.values).toEqual([0]);

      await store.dispatch('root/SetCounterAction', { counter: 7 });

      flushSync();

      expect(observed.values).toEqual([0, 7]);
    } finally {
      observed.stop();
    }
  });

  test('preserves presentation when another root branch changes', async () => {
    type RootState = { user: { name: string }; alert: string };
    type ReplaceAction = {
      type: 'ReplaceAction';
      payload: { state: RootState };
    };

    const initial: RootState = {
      user: { name: 'Ada' },
      alert: '',
    };
    const store = createStore<RootState, ReplaceAction, never>({
      initState: () => {
        return initial;
      },
      reducer: (_state, action) => {
        return {
          state: action.payload.state,
          effects: [],
        };
      },
      effector: async () => {},
    });
    const userPresenter = vi.fn((user: RootState['user']) => {
      return { label: user.name.toUpperCase() };
    });
    const observed = observe(() => {
      return store.state.user;
    }, userPresenter);
    const directPresenter = vi.fn((state: RootState) => {
      return { label: state.user.name.toUpperCase() };
    });
    const direct = observe(() => {
      return store.state;
    }, directPresenter);

    try {
      expect(userPresenter).toHaveBeenCalledTimes(1);

      expect(observed.values).toEqual([{ label: 'ADA' }]);

      await store.dispatch('root/ReplaceAction', {
        state: {
          ...initial,
          alert: 'Opened',
        },
      });

      flushSync();

      expect(userPresenter).toHaveBeenCalledTimes(1);

      expect(observed.values).toEqual([{ label: 'ADA' }]);

      expect(directPresenter).toHaveBeenCalledTimes(2);

      expect(direct.values).toEqual([{ label: 'ADA' }, { label: 'ADA' }]);

      await store.dispatch('root/ReplaceAction', {
        state: {
          user: { name: 'Grace' },
          alert: 'Opened',
        },
      });

      flushSync();

      expect(userPresenter).toHaveBeenCalledTimes(2);

      expect(observed.values).toEqual([{ label: 'ADA' }, { label: 'GRACE' }]);

      expect(directPresenter).toHaveBeenCalledTimes(3);
    } finally {
      observed.stop();

      direct.stop();
    }
  });

  test('isolates reactive state between stores created from the same config', async () => {
    const initial: CounterState = { counter: 0 };
    const config: StoreConfig<CounterState, CounterAction, never> = {
      initState: () => {
        return { ...initial };
      },
      reducer: (_state, action) => {
        return {
          state: { counter: action.payload.counter },
          effects: [],
        };
      },
      effector: async () => {},
    };
    const first = createStore(config);
    const second = createStore(config);
    const firstView = observe(
      () => {
        return first.state;
      },
      (state) => {
        return state.counter;
      },
    );
    const secondView = observe(
      () => {
        return second.state;
      },
      (state) => {
        return state.counter;
      },
    );

    try {
      expect(first.state).toEqual(initial);

      expect(second.state).toEqual(initial);

      expect(first.state).not.toBe(second.state);

      await first.dispatch('root/SetCounterAction', { counter: 7 });

      flushSync();

      expect(firstView.values).toEqual([0, 7]);

      expect(secondView.values).toEqual([0]);

      expect(second.state).toEqual(initial);

      await second.dispatch('root/SetCounterAction', { counter: 9 });

      flushSync();

      expect(firstView.values).toEqual([0, 7]);

      expect(secondView.values).toEqual([0, 9]);

      expect(first.state.counter).toBe(7);

      expect(second.state.counter).toBe(9);

      first.reset();

      flushSync();

      expect(first.state.counter).toBe(0);

      expect(second.state.counter).toBe(9);

      expect(firstView.values).toEqual([0, 7, 0]);

      expect(secondView.values).toEqual([0, 9]);
    } finally {
      firstView.stop();

      secondView.stop();
    }
  });

  test.each([
    {
      kind: 'primitive',
      initial: 0,
      next: 7,
    },
    {
      kind: 'array',
      initial: [0],
      next: [7],
    },
  ])('reactively replaces the $kind root', async ({ initial, next }) => {
    const store = createStore<typeof initial, { type: 'ReplaceAction' }, never>(
      {
        initState: () => {
          return initial;
        },
        reducer: () => {
          return {
            state: next,
            effects: [],
          };
        },
        effector: async () => {},
      },
    );
    const observed = observe(
      () => {
        return store.state;
      },
      (state) => {
        return state;
      },
    );

    try {
      expect(store.state).toBe(initial);

      await store.dispatch('root/ReplaceAction');

      flushSync();

      expect(store.state).toBe(next);

      expect(observed.values).toEqual([initial, next]);

      expect(observed.values[1]).toBe(next);

      store.reset();

      flushSync();

      expect(store.state).toBe(initial);

      expect(observed.values).toEqual([initial, next, initial]);
    } finally {
      observed.stop();
    }
  });

  test('uses the config fields read at each store creation', async () => {
    type Effect = { type: 'SaveEffect' };

    const originalFailure = new Error('original effect failed');
    const replacementFailure = new Error('replacement effect failed');
    const originalOnError = vi.fn();
    const replacementOnError = vi.fn();
    const config: StoreConfig<CounterState, CounterAction, Effect> = {
      initState: () => {
        return { counter: 0 };
      },
      reducer: (_state, action) => {
        return {
          state: { counter: action.payload.counter },
          effects: [{ type: 'SaveEffect' }],
        };
      },
      effector: async () => {
        throw originalFailure;
      },
      onError: originalOnError,
    };
    const first = createStore(config);

    config.initState = () => {
      return { counter: 10 };
    };

    config.reducer = (_state, action) => {
      return {
        state: { counter: action.payload.counter * 2 },
        effects: [{ type: 'SaveEffect' }],
      };
    };

    config.effector = async () => {
      throw replacementFailure;
    };

    config.onError = replacementOnError;

    const second = createStore(config);

    expect(first.state.counter).toBe(0);

    expect(second.state.counter).toBe(10);

    await first.dispatch('root/SetCounterAction', { counter: 3 });

    await second.dispatch('root/SetCounterAction', { counter: 3 });

    expect(first.state.counter).toBe(3);

    expect(second.state.counter).toBe(6);

    expect(originalOnError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: 'effect',
        error: originalFailure,
      }),
    );

    expect(replacementOnError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: 'effect',
        error: replacementFailure,
      }),
    );
  });
});

test('captures the factory and calls it without arguments on creation and every reset', async () => {
  const initialState = vi.fn(() => {
    return { counter: 0 };
  });
  const config: StoreConfig<CounterState, CounterAction, never> = {
    initState: initialState,
    reducer: (_state, action) => {
      return {
        state: { counter: action.payload.counter },
        effects: [],
      };
    },
    effector: async () => {},
  };
  const store = createStore(config);
  const originalStore = store;
  const originalDispatch = store.dispatch;
  const originalReset = store.reset;

  config.initState = () => {
    return { counter: 99 };
  };

  expect(initialState.mock.calls).toEqual([[]]);

  await store.dispatch('root/SetCounterAction', { counter: 8 });

  store.reset();

  expect(store.state).toEqual({ counter: 0 });

  store.reset({ excluded: ['counter'] });

  store.reset({ excluded: [] });

  expect(initialState.mock.calls).toEqual([[], [], [], []]);

  expect(store).toBe(originalStore);

  expect(store.dispatch).toBe(originalDispatch);

  expect(store.reset).toBe(originalReset);

  await store.dispatch('root/SetCounterAction', { counter: 12 });

  expect(store.state.counter).toBe(12);
});

test('publishes a complete reset once and preserves excluded scope presentation', async () => {
  type RootState = { user: { name: string }; alerts: string[]; count: number };
  type ReplaceAction = { type: 'ReplaceAction'; payload: { state: RootState } };

  const store = createStore<RootState, ReplaceAction, never>({
    initState: () => {
      return {
        user: { name: '' },
        alerts: [],
        count: 0,
      };
    },
    reducer: (_state, action) => {
      return {
        state: action.payload.state,
        effects: [],
      };
    },
    effector: async () => {},
  });
  const selected = { name: 'Ada' };

  await store.dispatch('root/ReplaceAction', {
    state: {
      user: selected,
      alerts: ['open'],
      count: 8,
    },
  });

  const presenter = vi.fn((user: RootState['user']) => {
    return user.name;
  });
  const scope = observe(() => {
    return store.state.user;
  }, presenter);
  const root = observe(
    () => {
      return store.state;
    },
    (state) => {
      return {
        name: state.user.name,
        alerts: state.alerts.length,
        count: state.count,
      };
    },
  );

  try {
    store.reset({ excluded: ['user'] });

    flushSync();

    expect(store.state.user).toBe(selected);

    expect(presenter).toHaveBeenCalledTimes(1);

    expect(scope.values).toEqual(['Ada']);

    expect(root.values).toEqual([
      {
        name: 'Ada',
        alerts: 1,
        count: 8,
      },
      {
        name: 'Ada',
        alerts: 0,
        count: 0,
      },
    ]);

    store.reset();

    flushSync();

    expect(presenter).toHaveBeenCalledTimes(2);

    expect(scope.values).toEqual(['Ada', '']);
  } finally {
    scope.stop();

    root.stop();
  }
});

test('does not change state or notify consumers if a reset factory fails', () => {
  const failure = new Error('reset factory failed');
  let fail = false;
  const onError = vi.fn();
  const store = createStore<CounterState, CounterAction, never>({
    initState: () => {
      if (fail) {
        throw failure;
      }

      return { counter: 0 };
    },
    reducer: (state) => {
      return {
        state,
        effects: [],
      };
    },
    effector: async () => {},
    onError,
  });
  const previous = store.state;
  const observed = observe(
    () => {
      return store.state;
    },
    (state) => {
      return state.counter;
    },
  );

  try {
    fail = true;

    store.reset();

    expect(onError).toHaveBeenCalledExactlyOnceWith({
      kind: 'reset',
      error: failure,
    });

    flushSync();

    expect(store.state).toBe(previous);

    expect(observed.values).toEqual([0]);
  } finally {
    observed.stop();
  }
});

test('blocks late delivery from a pending page effect after reset', async () => {
  const gate = Promise.withResolvers<void>();

  type Action = { type: 'StartAction' } | { type: 'CompleteAction' };

  const store = createStore<CounterState, Action, { type: 'WaitEffect' }>({
    initState: () => {
      return { counter: 0 };
    },
    reducer: (state, action) => {
      return action.type === 'StartAction'
        ? {
            state: { counter: 100 },
            effects: [{ type: 'WaitEffect' }],
          }
        : {
            state: { counter: state.counter + 1 },
            effects: [],
          };
    },
    effector: async (_effect, dispatch) => {
      await gate.promise;

      await dispatch('root/CompleteAction');
    },
  });
  let settled = false;
  const pending = store.dispatch('root/StartAction').then(() => {
    settled = true;
  });

  expect(store.state.counter).toBe(100);

  store.reset();

  expect(store.state.counter).toBe(0);

  expect(settled).toBe(false);

  gate.resolve();

  await pending;

  expect(store.state.counter).toBe(0);

  expect(settled).toBe(true);
});

describe('selective persistence', () => {
  const initState = () => {
    return {
      sidebar: {
        status: {
          open: false,
          loading: false,
        },
      },
      user: { page: 1 },
    };
  };

  type State = ReturnType<typeof initState>;
  type Action = { type: 'Update'; payload: State };

  const setup = (storage: PersistStorage, onError = vi.fn()) => {
    return createStore<State, Action, never>({
      initState,
      reducer: (_, action) => {
        return {
          state: action.payload,
          effects: [],
        };
      },
      effector: async () => {},
      persist: {
        storage,
        prefix: 'app',
        scopes: {
          sidebar: {
            fields: ['status.open'],
            onError,
          },
          user: {
            fields: ['page'],
            onError,
          },
        },
      },
    });
  };
  const memory = () => {
    const data = new Map([['foreign', 'keep']]);
    const storage: PersistStorage = {
      get: (key) => {
        return data.get(key) ?? null;
      },
      set: (key, value) => {
        data.set(key, value);
      },
      remove: (key) => {
        data.delete(key);
      },
    };

    return {
      storage,
      data,
    };
  };
  const changed = {
    sidebar: {
      status: {
        open: true,
        loading: true,
      },
    },
    user: { page: 3 },
  };

  test('destroy prevents pending hydration from replacing the last state', async () => {
    const pending = Promise.withResolvers<string>();
    const store = setup({
      get: () => {
        return pending.promise;
      },
      set: vi.fn(),
      remove: vi.fn(),
    });
    const before = store.state;

    store.destroy();

    pending.resolve(
      JSON.stringify({
        version: 1,
        data: { page: 7 },
      }),
    );

    await store.persistence?.ready;

    expect(store.state).toBe(before);
  });

  test('round trips selected fields and ignores extra data, including nested siblings', async () => {
    const { storage, data } = memory();
    const first = setup(storage);

    await first.dispatch('root/Update', changed);

    await first.persistence?.flush();

    const saved = JSON.parse(data.get('app:sidebar') ?? 'null');

    expect(saved).toEqual({
      version: 1,
      data: { status: { open: true } },
    });

    saved.data.status.loading = true;

    saved.data.other = 1;

    data.set('app:sidebar', JSON.stringify(saved));

    const store = setup(storage);

    await store.persistence?.ready;

    expect(store.state).toEqual({
      sidebar: {
        status: {
          open: true,
          loading: false,
        },
      },
      user: { page: 3 },
    });

    store.reset({ excluded: ['sidebar'] });

    await store.persistence?.flush();

    const next = setup(storage);

    await next.persistence?.ready;

    expect(next.state.user.page).toBe(1);

    expect(next.state.sidebar.status.open).toBe(true);

    await next.persistence?.remove('sidebar');

    expect(data.has('app:sidebar')).toBe(false);

    expect(next.state.sidebar.status.open).toBe(true);

    expect(data.get('foreign')).toBe('keep');
  });

  test('preserves a nested field in memory and writes only configured fields', async () => {
    const { storage, data } = memory();
    const store = setup(storage);

    await store.dispatch('root/Update', changed);

    store.reset({ excluded: ['sidebar.status.loading', 'user'] });

    await store.persistence?.flush();

    expect(store.state.sidebar.status).toEqual({
      open: false,
      loading: true,
    });

    expect(store.state.user).toBe(changed.user);

    expect(JSON.parse(data.get('app:sidebar') ?? 'null').data).toEqual({
      status: { open: false },
    });

    const restored = setup(storage);

    await restored.persistence?.ready;

    expect(restored.state.sidebar).toEqual(initState().sidebar);

    expect(restored.state.user.page).toBe(3);
  });

  test('ignores a stale version for one key without discarding other scopes', async () => {
    const { storage, data } = memory();
    const first = setup(storage);

    await first.dispatch('root/Update', changed);

    await first.persistence?.flush();

    const saved = JSON.parse(data.get('app:sidebar') ?? 'null');

    data.set(
      'app:sidebar',
      JSON.stringify({
        ...saved,
        version: 2,
      }),
    );

    const store = setup(storage);

    await store.persistence?.ready;

    expect(store.state.sidebar).toEqual(initState().sidebar);

    expect(store.state.user.page).toBe(3);
  });

  test('only changed selected values take precedence over a pending read', async () => {
    const { storage, data } = memory();
    const first = setup(storage);

    await first.dispatch('root/Update', changed);

    await first.persistence?.flush();

    const pending = Promise.withResolvers<void>();
    const set = vi.spyOn(storage, 'set');
    const store = setup({
      ...storage,
      get: async (key) => {
        const value = data.get(key);

        await pending.promise;

        return value ?? null;
      },
    });

    await store.dispatch('root/Update', {
      sidebar: {
        status: {
          open: false,
          loading: true,
        },
      },
      user: { page: 7 },
    });

    pending.resolve();

    await store.persistence?.ready;

    expect(store.state).toEqual({
      sidebar: {
        status: {
          open: true,
          loading: true,
        },
      },
      user: { page: 7 },
    });

    await store.persistence?.flush();

    expect(set).toHaveBeenCalledExactlyOnceWith('app:user', expect.any(String));

    expect(JSON.parse(data.get('app:user') ?? 'null').data.page).toBe(7);
  });

  test('reset before hydration wins even if state still equals defaults', async () => {
    const { storage } = memory();
    const first = setup(storage);

    await first.dispatch('root/Update', changed);

    await first.persistence?.flush();

    const second = setup(storage);

    second.reset();

    await second.persistence?.flush();

    const third = setup(storage);

    await third.persistence?.ready;

    expect(third.state).toEqual(initState());
  });
});

test('session reset is synchronous and destroy blocks later store updates', async () => {
  type Effect = { type: 'Watch'; lifetime: 'session' };

  const cleanup = vi.fn();
  const store = createStore<CounterState, CounterAction, Effect>({
    initState: () => {
      return { counter: 0 };
    },
    reducer: (_, action) => {
      return {
        state: action.payload,
        effects: [
          {
            type: 'Watch',
            lifetime: 'session',
          },
        ],
      };
    },
    effector: async (_, __, context) => {
      context?.signal.addEventListener('abort', cleanup);
    },
  });

  await store.dispatch('root/SetCounterAction', { counter: 7 });

  store.reset({ excluded: ['counter'] });

  expect(store.state.counter).toBe(7);

  expect(cleanup).not.toHaveBeenCalled();

  store.reset({ lifetime: 'session' });

  expect(store.state.counter).toBe(0);

  expect(cleanup).toHaveBeenCalledTimes(1);

  store.destroy();

  await store.dispatch('root/SetCounterAction', { counter: 10 });

  expect(store.state.counter).toBe(0);
});
