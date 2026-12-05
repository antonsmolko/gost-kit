import { expect, test, vi } from 'vitest';
import { createDispatch, define, effecting } from '../../../fc';
import { createApiClient, createApiEffect } from '../../../api';
import type { TestPaths } from '../../../api/types/api-client.test';
import type { NavigateEffect } from '../../../navigation/domain/fc/effect';
import { createAppEffector } from './effector';
import type { AppEffect } from './effect';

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
