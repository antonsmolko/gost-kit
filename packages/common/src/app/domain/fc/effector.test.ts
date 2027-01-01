import { expect, test, vi } from 'vitest';
import { createDispatch, define, effecting } from '../../../fc';
import {
  createApiClient,
  createApiEffect,
  responsePipeline,
  type ApiFailure,
} from '../../../api';
import type { TestPaths } from '../../../api/types/api-client.test';
import type { NavigateEffect } from '../../../navigation/domain/fc/effect';
import {
  createErrorAlertEffect,
  createSuccessAlertEffect,
  createWarningAlertEffect,
  createInfoAlertEffect,
} from './show-alert-effect';
import { createAppEffector } from './effector';
import type { AppEffect } from './effect';
import type { AppEffectorOptions } from '../../types/app-effector-options';

type Action = { type: 'Go' };
type Effect = AppEffect<TestPaths, Action, 'login'> | { type: 'CustomEffect' };

const api = createApiClient<TestPaths>({
  baseUrl: 'https://example.test',
  fetch: async () => {
    return Response.json({
      id: 1,
      name: 'Ada',
    });
  },
});

const effect: NavigateEffect<'login'> = {
  type: 'NavigateEffect',
  target: 'login',
  replace: true,
};

test('preserves existing two-parameter app options annotations', () => {
  const options: AppEffectorOptions<TestPaths, 'login'> = {
    api,
    navigation: () => {},
  };
  const handlers = createAppEffector<TestPaths, Action, 'login'>(options);

  expect(handlers.ApiEffect).toBeTypeOf('function');
});

test.each(['http', 'contract'] as const)(
  'reports hook exceptions with the original %s failure attached',
  async (kind) => {
    type Action = { type: 'Load' } | { type: 'Failed' };
    type Effect = AppEffect<TestPaths, Action>;

    const fallback = {
      code: 'INVALID_RESPONSE',
      message: 'Invalid response',
      path: [],
    };
    const errors = [fallback];
    const failure: ApiFailure =
      kind === 'http'
        ? {
            kind,
            status: 401,
            errors: [],
          }
        : {
            kind,
            errors,
          };
    const hookError = new Error('Failure hook crashed');
    const onLocalError = vi.fn(() => {
      return { action: 'root/Failed' as const };
    });
    const operation = define.operation<TestPaths>()({
      method: 'get',
      url: '/interface',
      response: responsePipeline.validate(() => {
        return errors;
      }),
    });
    const handlers = createAppEffector<TestPaths, Action>({
      api: createApiClient<TestPaths>({
        baseUrl: 'https://example.test',
        fetch: async () => {
          return kind === 'http'
            ? new Response(null, { status: 401 })
            : Response.json({
                id: 1,
                name: 'Ada',
              });
        },
      }),
      navigation: () => {},
      onApiFailure: () => {
        throw hookError;
      },
    });
    const onError = vi.fn();
    const dispatch = createDispatch<number, Action, Effect>({
      readState: () => {
        return 0;
      },
      writeState: () => {},
      reducer: (state, action) => {
        return {
          state,
          effects:
            action.type === 'Load'
              ? [
                  createApiEffect(operation, {
                    defaultError: fallback,
                    onError: onLocalError,
                  }),
                ]
              : [],
        };
      },
      effector: effecting<Action, Effect, readonly [typeof handlers]>(handlers),
      onError,
    });

    await dispatch('root/Load');

    expect(onLocalError).not.toHaveBeenCalled();

    expect(onError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: 'effect',
        error: expect.objectContaining({
          cause: {
            error: hookError,
            failure,
          },
        }),
      }),
    );
  },
);

test('waits for shared failure dispatch before delivering the local error', async () => {
  type Action = { type: 'SessionExpired' } | { type: 'Failed' };

  const completion = Promise.withResolvers<void>();
  const started = Promise.withResolvers<void>();
  const onError = vi.fn(() => {
    return { action: 'root/Failed' as const };
  });
  const handlers = createAppEffector<TestPaths, Action>({
    api: createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        return new Response(null, { status: 401 });
      },
    }),
    navigation: () => {},
    onApiFailure: () => {
      return { action: 'root/SessionExpired' };
    },
  });
  const dispatch = vi.fn(async () => {
    started.resolve();

    await completion.promise;
  });
  let settled = false;
  const running = handlers
    .ApiEffect({
      effect: createApiEffect(
        define.operation<TestPaths>()({
          method: 'get',
          url: '/interface',
        }),
        {
          defaultError: {
            code: 'LOAD',
            message: 'Failed',
            path: [],
          },
          onError,
        },
      ),
      dispatch,
    })
    .then(() => {
      settled = true;
    });

  await started.promise;

  expect(onError).not.toHaveBeenCalled();

  expect(settled).toBe(false);

  expect(dispatch).toHaveBeenCalledExactlyOnceWith({
    action: 'root/SessionExpired',
  });

  completion.resolve();

  await running;

  expect(onError).toHaveBeenCalledOnce();

  expect(settled).toBe(true);
});

test('composes with other effect handlers and awaits navigation without dispatching', async () => {
  let finish: () => void = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const adapter = vi.fn((_effect: NavigateEffect<'login'>) => {
    return pending;
  });
  const handlers = createAppEffector<TestPaths, Action, 'login'>({
    api,
    navigation: adapter,
  });
  const other = define.effector<Action, { type: 'CustomEffect' }>({
    CustomEffect: async () => {},
  });
  const effector = effecting<
    Action,
    Effect,
    readonly [typeof handlers, typeof other]
  >(handlers, other);
  const dispatch = vi.fn(async () => {});
  let settled = false;
  const running = effector(effect, dispatch).then(() => {
    settled = true;
  });

  await Promise.resolve();

  expect(adapter).toHaveBeenCalledExactlyOnceWith(effect);

  expect(settled).toBe(false);

  finish();

  await running;

  expect(settled).toBe(true);

  expect(dispatch).not.toHaveBeenCalled();
});

test.each(['throw', 'reject'] as const)(
  'navigation %s reaches the store effect error reporter',
  async (mode) => {
    const failure = new Error('Navigation failed');
    const handlers = createAppEffector<TestPaths, Action, 'login'>({
      api,
      navigation: () => {
        if (mode === 'throw') {
          throw failure;
        }

        return Promise.reject(failure);
      },
    });
    const effector = effecting<
      Action,
      AppEffect<TestPaths, Action, 'login'>,
      readonly [typeof handlers]
    >(handlers);
    const onError = vi.fn();
    const dispatch = createDispatch<
      number,
      Action,
      AppEffect<TestPaths, Action, 'login'>
    >({
      readState: () => {
        return 0;
      },
      writeState: () => {},
      reducer: () => {
        return {
          state: 0,
          effects: [effect],
        };
      },
      effector,
      onError,
    });

    await dispatch('root/Go');

    expect(onError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: 'effect',
        error: failure,
        effect,
      }),
    );
  },
);

test('dispatch action handler waits for forwarding to finish', async () => {
  const handlers = createAppEffector<TestPaths, Action>({
    api,
    navigation: () => {},
  });
  const completion = Promise.withResolvers<void>();
  const dispatch = vi.fn(async () => {
    await completion.promise;
  });
  let settled = false;
  const pending = handlers
    .DispatchActionEffect({
      effect: {
        type: 'DispatchActionEffect',
        action: { action: 'root/Go' },
      },
      dispatch,
    })
    .then(() => {
      settled = true;
    });

  await Promise.resolve();

  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ action: 'root/Go' });

  expect(settled).toBe(false);

  completion.resolve();

  await pending;

  expect(settled).toBe(true);
});

test('app effector executes the API handler with typed callback data', async () => {
  const operation = define.operation<TestPaths>()({
    method: 'get',
    url: '/users/{id}',
  });
  const handlers = createAppEffector<TestPaths, Action>({
    api,
    navigation: () => {},
  });
  const dispatch = vi.fn(async () => {});

  await handlers.ApiEffect({
    effect: createApiEffect(operation, {
      params: { path: { id: 1 } },
      defaultError: {
        code: 'LOAD',
        message: 'Failed',
        path: [],
      },
      onSuccess: (user) => {
        expect(user?.name).toBe('Ada');

        return { action: 'root/Go' };
      },
    }),
    dispatch,
  });

  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ action: 'root/Go' });
});

test('API failure hook dispatches its action and preserves operation error delivery', async () => {
  type FailureAction = { type: 'SessionExpired' } | { type: 'Failed' };

  const operation = define.operation<TestPaths>()({
    method: 'get',
    url: '/users/{id}',
    auth: true,
  });
  const failure = {
    kind: 'http' as const,
    status: 401,
    errors: [],
  };
  const onApiFailure = vi.fn(() => {
    return { action: 'root/SessionExpired' as const };
  });
  const handlers = createAppEffector<TestPaths, FailureAction>({
    api: createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        return new Response(null, { status: 401 });
      },
    }),
    navigation: () => {},
    onApiFailure,
  });
  const dispatch = vi.fn(async () => {});

  await handlers.ApiEffect({
    effect: createApiEffect(operation, {
      params: { path: { id: 1 } },
      defaultError: {
        code: 'LOAD',
        message: 'Failed',
        path: [],
      },
      onError: () => {
        return { action: 'root/Failed' };
      },
    }),
    dispatch,
  });

  expect(onApiFailure).toHaveBeenCalledExactlyOnceWith({
    operation,
    failure,
  });

  expect(dispatch.mock.calls).toEqual([
    [{ action: 'root/SessionExpired' }],
    [{ action: 'root/Failed' }],
  ]);
});

test('shared failure action updates store before the operation error action', async () => {
  type Action =
    { type: 'Load' } | { type: 'SessionExpired' } | { type: 'Failed' };
  type Effect = AppEffect<TestPaths, Action>;

  let state = {
    authenticated: true,
    failedWhileAuthenticated: true,
  };
  const operation = define.operation<TestPaths>()({
    method: 'get',
    url: '/interface',
  });
  const handlers = createAppEffector<TestPaths, Action>({
    api: createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        return new Response(null, { status: 401 });
      },
    }),
    navigation: () => {},
    onApiFailure: () => {
      return { action: 'root/SessionExpired' };
    },
  });
  const dispatch = createDispatch<typeof state, Action, Effect>({
    readState: () => {
      return state;
    },
    writeState: (next) => {
      state = next;
    },
    reducer: (current, action) => {
      if (action.type === 'Load') {
        return {
          state: current,
          effects: [
            createApiEffect(operation, {
              defaultError: {
                code: 'LOAD',
                message: 'Failed',
                path: [],
              },
              onError: () => {
                return { action: 'root/Failed' };
              },
            }),
          ],
        };
      }

      return {
        state:
          action.type === 'SessionExpired'
            ? {
                ...current,
                authenticated: false,
              }
            : {
                ...current,
                failedWhileAuthenticated: current.authenticated,
              },
        effects: [],
      };
    },
    effector: effecting<Action, Effect, readonly [typeof handlers]>(handlers),
  });

  await dispatch('root/Load');

  expect(state).toEqual({
    authenticated: false,
    failedWhileAuthenticated: false,
  });
});

test.each([
  {
    type: 'error',
    create: createErrorAlertEffect,
  },
  {
    type: 'success',
    create: createSuccessAlertEffect,
  },
  {
    type: 'warning',
    create: createWarningAlertEffect,
  },
  {
    type: 'info',
    create: createInfoAlertEffect,
  },
])('delivers the $type alert only on execution', async ({ type, create }) => {
  const showAlert = vi.fn();
  const handlers = createAppEffector<TestPaths, Action>({
    api,
    navigation: () => {},
    showAlert,
  });
  const message = '  Привет!\nSecond line  ';
  const alert: AppEffect<TestPaths, Action> = create(message);

  expect(alert).toEqual({
    type: 'ShowAlertEffect',
    payload: {
      type,
      message,
    },
  });

  expect(showAlert).not.toHaveBeenCalled();

  await handlers.ShowAlertEffect({
    effect: alert,
    dispatch: vi.fn(),
  });

  expect(showAlert).toHaveBeenCalledExactlyOnceWith({
    type,
    message,
  });
});

test('one alert effect awaits one adapter call without dispatching', async () => {
  const pending = Promise.withResolvers<void>();
  const showAlert = vi.fn(() => {
    return pending.promise;
  });
  const dispatch = vi.fn(async () => {});
  const handlers = createAppEffector<TestPaths, Action>({
    api,
    navigation: () => {},
    showAlert,
  });
  const payload = {
    type: 'error',
    message: 'Offline',
  } as const;
  const completed = vi.fn();
  const result = handlers
    .ShowAlertEffect({
      effect: {
        type: 'ShowAlertEffect',
        payload,
      },
      dispatch,
    })
    .then(completed);

  await Promise.resolve();

  expect(completed).not.toHaveBeenCalled();

  pending.resolve();

  await result;

  expect(showAlert).toHaveBeenCalledExactlyOnceWith(payload);

  expect(dispatch).not.toHaveBeenCalled();
});

test('applications without an alert adapter ignore alert effects', async () => {
  const dispatch = vi.fn(async () => {});
  const handlers = createAppEffector<TestPaths, Action>({
    api,
    navigation: () => {},
  });

  await handlers.ShowAlertEffect({
    effect: {
      type: 'ShowAlertEffect',
      payload: {
        type: 'info',
        message: 'Saved',
      },
    },
    dispatch,
  });

  expect(dispatch).not.toHaveBeenCalled();
});
