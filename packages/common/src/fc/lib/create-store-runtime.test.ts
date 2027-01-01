import { expect, test, vi } from 'vitest';
import { createApiClient, createApiEffect, responsePipeline } from '../../api';
import type { TestPaths } from '../../api/types/api-client.test';
import {
  appReducer,
  createAppEffector,
  createErrorAlertEffect,
  type AppAction,
  type AppEffect,
} from '../../app';
import type { EffectContext } from '../types/effect-context';
import type { EffectLifetime } from '../types/effect-lifetime';
import type { Dispatch } from '../types/dispatch';
import type { ScopedActions } from '../types/scoped-actions';
import type { Effector } from '../types/effector';
import { createReset } from './create-reset';
import { createStoreRuntime } from './create-store-runtime';
import { define } from './define';
import { effecting } from './effecting';
import { reducing } from './reducing';

type State = { user: { id: number }; name: string };
type Action = ScopedActions<{
  app: AppAction<'login', State>;
  root:
    | { type: 'Run'; payload: Effect[] }
    | { type: 'Received'; payload: string }
    | { type: 'Failed' };
}>;
type Effect =
  | AppEffect<TestPaths, Action, 'login', State>
  | { type: 'Poll'; lifetime?: EffectLifetime };

const operation = define.operation<TestPaths>()({
  method: 'get',
  url: '/interface',
});
const fallback = {
  code: 'LOAD',
  message: 'Failed',
  path: [],
};

const setup = () => {
  const initState = () => {
    return {
      user: { id: 0 },
      name: 'initial',
    };
  };
  let state = {
    user: { id: 1 },
    name: 'before',
  };
  const readState = () => {
    return state;
  };
  const writeState = (next: State) => {
    state = next;
  };
  const requests: {
    signal: AbortSignal;
    respond: (response: Response) => void;
  }[] = [];
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: (request) => {
      // Deliberately complete requests even after their signal is aborted.
      return new Promise<Response>((resolve) => {
        requests.push({
          signal: request.signal,
          respond: resolve,
        });
      });
    },
  });
  const navigate = vi.fn(() => {
    return readState();
  });
  const showAlert = vi.fn();
  const onError = vi.fn();
  const onApiFailure = vi.fn(() => {
    return { action: 'root/Failed' } as const;
  });
  const onSuccess = vi.fn((data: { name: string }) => {
    return {
      action: 'root/Received',
      payload: data.name,
    } as const;
  });
  const failed = vi.fn(() => {
    return { action: 'root/Failed' } as const;
  });
  const poll =
    vi.fn<(access: EffectContext & { dispatch: Dispatch<Action> }) => void>();
  const effector: Effector<Action, Effect> = effecting(
    createAppEffector<TestPaths, Action, 'login', State>({
      api,
      showAlert,
      onApiFailure,
      navigation: () => {
        navigate();
      },
    }),
    define.effector<Action, Extract<Effect, { type: 'Poll' }>>({
      Poll: async ({ signal, dispatch, reset, destroy }) => {
        if (!signal || !reset || !destroy) {
          throw new Error('Missing effect context');
        }
        poll({
          dispatch,
          signal,
          reset,
          destroy,
        });
      },
    }),
  );
  const reducer = reducing<State, Action, Effect>({
    app: appReducer,
    root: {
      Run: ({ action }) => {
        return { effects: action.payload };
      },
      Received: ({ state: previous, action }) => {
        return {
          state: {
            ...previous,
            name: action.payload,
          },
        };
      },
      Failed: () => {
        return {
          effects: [
            createErrorAlertEffect('Failed'),
            {
              type: 'NavigateEffect',
              target: 'login',
            },
          ],
        };
      },
    },
  });
  const runtime = createStoreRuntime<State, Action, Effect>(
    {
      readState,
      writeState,
      reducer,
      effector,
      onError,
    },
    createReset<State>({
      readState,
      writeState,
      initState,
      onError,
    }),
  );
  const run = (...effects: Effect[]) => {
    return runtime.dispatch('root/Run', effects);
  };
  const load = (lifetime?: EffectLifetime) => {
    return run(
      createApiEffect(operation, {
        lifetime,
        defaultError: fallback,
        onSuccess,
        onError: failed,
      }),
    );
  };

  return {
    ...runtime,
    readState,
    run,
    load,
    requests,
    poll,
    navigate,
    showAlert,
    onApiFailure,
    onSuccess,
    onError,
    failed,
  };
};

test('reset and navigation start synchronously in list order', async () => {
  const store = setup();
  const pending = store.run(
    {
      type: 'ResetEffect',
      options: {
        lifetime: 'session',
        excluded: ['user.id'],
      },
    },
    {
      type: 'NavigateEffect',
      target: 'login',
    },
  );

  expect(store.navigate).toHaveBeenCalledTimes(1);

  expect(store.navigate).toHaveReturnedWith({
    user: { id: 1 },
    name: 'initial',
  });

  await pending;

  const reset = store.dispatch('app/ResetAction');

  expect(store.readState().user.id).toBe(0);

  await reset;

  expect(store.onError).not.toHaveBeenCalled();
});

test.each(['direct', 'action', 'effect'] as const)(
  'destroy via %s is terminal, reentrant and isolated',
  async (mode) => {
    const store = setup();
    const other = setup();
    const cleanup = vi.fn(() => {
      store.destroy();
    });

    store.poll.mockImplementation(({ signal }) => {
      signal.addEventListener('abort', cleanup);
    });

    await store.run({
      type: 'Poll',
      lifetime: 'app',
    });

    await other.run({
      type: 'Poll',
      lifetime: 'app',
    });

    if (mode === 'direct') {
      store.destroy();
    }

    if (mode === 'action') {
      await store.dispatch('app/DestroyAction');
    }

    if (mode === 'effect') {
      await store.run(
        { type: 'DestroyEffect' },
        {
          type: 'NavigateEffect',
          target: 'login',
        },
      );
    }

    store.destroy();

    store.reset();

    await store.run({ type: 'Poll' });

    await store.poll.mock.calls[0][0].dispatch('root/Received', 'late');

    expect(store.readState().name).toBe('before');

    expect(cleanup).toHaveBeenCalledTimes(1);

    expect(store.poll).toHaveBeenCalledTimes(1);

    expect(store.navigate).not.toHaveBeenCalled();

    expect(other.poll.mock.calls[0][0].signal.aborted).toBe(false);

    await other.dispatch('root/Received', 'alive');

    expect(other.readState().name).toBe('alive');

    expect(store.onError).not.toHaveBeenCalled();
  },
);

test.each(['page', 'session', 'app'] as const)(
  '%s boundary applies equally to API and custom effects',
  async (boundary) => {
    const store = setup();
    const pending = [
      store.load(),
      store.load('page'),
      store.load('session'),
      store.load('app'),
    ];

    await store.run(
      { type: 'Poll' },
      {
        type: 'Poll',
        lifetime: 'page',
      },
      {
        type: 'Poll',
        lifetime: 'session',
      },
      {
        type: 'Poll',
        lifetime: 'app',
      },
    );

    if (boundary === 'app') {
      store.destroy();
    } else {
      await store.dispatch('app/ResetAction', {
        lifetime: boundary,
        excluded: ['name'],
      });
    }

    const expected = [true, true, boundary !== 'page', boundary === 'app'];

    expect(
      store.requests.map(({ signal }) => {
        return signal.aborted;
      }),
    ).toEqual(expected);

    expect(
      store.poll.mock.calls.map(([{ signal }]) => {
        return signal.aborted;
      }),
    ).toEqual(expected);

    const deliveries = store.poll.mock.calls.map(([{ dispatch }], index) => {
      const before = store.readState().name;

      const delivery = dispatch('root/Received', String(index));

      expect(delivery).toBeInstanceOf(Promise);

      expect(store.readState().name).toBe(
        expected[index] ? before : String(index),
      );

      return delivery;
    });

    await Promise.all(deliveries);

    store.requests.forEach(({ respond }) => {
      respond(
        Response.json({
          id: 1,
          name: 'ok',
        }),
      );
    });

    await Promise.all(pending);

    expect(store.onSuccess).toHaveBeenCalledTimes(
      expected.filter((value) => {
        return !value;
      }).length,
    );

    expect(store.onError).not.toHaveBeenCalled();
  },
);

test.each([
  [true, 200],
  [false, 200],
  [true, 401],
  [false, 401],
] as const)(
  'late response cannot reach a reopened form (A first: %s, status: %i)',
  async (first, status) => {
    const store = setup();
    const pendingA = store.load();

    store.reset();

    const pendingB = store.load();
    const a = async () => {
      store.requests[0].respond(
        Response.json(
          {
            id: 1,
            name: 'A',
          },
          { status },
        ),
      );

      await pendingA;
    };
    const b = async () => {
      store.requests[1].respond(
        Response.json({
          id: 2,
          name: 'B',
        }),
      );

      await pendingB;
    };

    if (first) {
      await a();

      expect(store.readState().name).toBe('initial');

      await b();
    } else {
      await b();

      await a();
    }
    expect(store.readState().name).toBe('B');

    expect(store.onSuccess).toHaveBeenCalledTimes(1);

    expect(store.onApiFailure).not.toHaveBeenCalled();

    expect(store.failed).not.toHaveBeenCalled();

    expect(store.showAlert).not.toHaveBeenCalled();

    expect(store.navigate).not.toHaveBeenCalled();

    expect(store.onError).not.toHaveBeenCalled();
  },
);

test('reset during mapping prevents callbacks after transport completion', async () => {
  const store = setup();
  const started = Promise.withResolvers<void>();
  const gate = Promise.withResolvers<string>();
  const mapped = define.operation<TestPaths>()({
    method: 'get',
    url: '/interface',
    response: responsePipeline.map(async () => {
      started.resolve();

      return gate.promise;
    }),
  });
  const callback = vi.fn((name: string) => {
    return {
      action: 'root/Received',
      payload: name,
    } as const;
  });
  const pending = store.run(
    createApiEffect(mapped, {
      defaultError: fallback,
      onSuccess: callback,
    }),
  );

  store.requests[0].respond(
    Response.json({
      id: 1,
      name: 'old',
    }),
  );

  await started.promise;

  store.reset();

  gate.resolve('stale');

  await pending;

  expect(callback).not.toHaveBeenCalled();

  expect(store.readState().name).toBe('initial');
});

test('a session check survives page reset and an active failure still reaches both hooks', async () => {
  const store = setup();
  const pending = store.load('session');

  store.reset();

  store.requests[0].respond(Response.json({}, { status: 401 }));

  await pending;

  expect(store.onApiFailure).toHaveBeenCalledTimes(1);

  expect(store.failed).toHaveBeenCalledTimes(1);

  expect(store.onError).not.toHaveBeenCalled();
});

test('a reset triggered by the shared failure action suppresses the local callback', async () => {
  const store = setup();

  store.navigate.mockImplementation(() => {
    store.reset();

    return store.readState();
  });

  const pending = store.load();

  store.requests[0].respond(Response.json({}, { status: 401 }));

  await pending;

  expect(store.onApiFailure).toHaveBeenCalledTimes(1);

  expect(store.failed).not.toHaveBeenCalled();

  expect(store.onError).not.toHaveBeenCalled();
});

test('reset between the success callback and dispatch drops the returned action', async () => {
  const store = setup();

  store.onSuccess.mockImplementation(({ name }) => {
    store.reset();

    return {
      action: 'root/Received',
      payload: name,
    };
  });

  const pending = store.load();

  store.requests[0].respond(
    Response.json({
      id: 1,
      name: 'stale',
    }),
  );

  await pending;

  expect(store.onSuccess).toHaveBeenCalledTimes(1);

  expect(store.readState().name).toBe('initial');

  expect(store.onError).not.toHaveBeenCalled();
});

test('a failed API delivery step reaches the store error reporter once', async () => {
  const store = setup();
  const problem = new Error('Invalid callback');

  store.onSuccess.mockImplementation(() => {
    throw problem;
  });

  const pending = store.load();

  store.requests[0].respond(
    Response.json({
      id: 1,
      name: 'Ada',
    }),
  );

  await pending;

  expect(store.onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      kind: 'effect',
      error: problem,
    }),
  );

  expect(store.failed).not.toHaveBeenCalled();
});

test('old page cannot reset the next page or destroy its store', async () => {
  const store = setup();

  await store.run({ type: 'Poll' });

  store.reset();

  await store.dispatch('root/Received', 'new');

  await store.run({ type: 'Poll' });

  const [[previous], [current]] = store.poll.mock.calls;

  previous.reset({ lifetime: 'session' });

  previous.destroy();

  expect(store.readState().name).toBe('new');

  expect(current.signal.aborted).toBe(false);

  expect(store.signal.aborted).toBe(false);

  current.reset();

  expect(store.readState().name).toBe('initial');

  expect(store.onError).not.toHaveBeenCalled();
});

test('session access survives a page reset and expires on session reset', async () => {
  const store = setup();

  await store.run({
    type: 'Poll',
    lifetime: 'session',
  });

  store.reset();

  await store.dispatch('root/Received', 'new');

  const previous = store.poll.mock.calls[0][0];

  previous.reset({ lifetime: 'session' });

  expect(store.readState().name).toBe('initial');

  previous.destroy();

  expect(store.signal.aborted).toBe(false);

  expect(store.onError).not.toHaveBeenCalled();
});
