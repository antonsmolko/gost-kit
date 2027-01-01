import { expect, test, vi } from 'vitest';
import { createApiClient, createRetryManager } from '@gost-kit/common';
import type { Paths } from '../api/paths';
import type { UserDto } from '../features/user/data/dto/user-dto';
import { loadUser } from '../features/user/data/api/load-user';
import { createRootStore } from './root';
import { createSyntheticApi } from '../api/create-synthetic-api';
import type { User } from '../features/user/domain/entities/user';

const userDto: UserDto = {
  user_id: 1,
  full_name: 'Ada',
  email: 'ada@example.test',
};
const user: User = {
  id: '1',
  name: 'Ada',
  email: 'ada@example.test',
};

test('dispatch applies an input action synchronously and returns a promise', async () => {
  const root = createRootStore(
    createSyntheticApi(async () => {
      return userDto;
    }),
  );
  const completed = root.dispatch('users/SetEmailAction', {
    email: user.email,
  });

  expect(root.state.user.email).toBe(user.email);

  await completed;
});

test('await dispatch waits for API and the success receiver action', async () => {
  const request = Promise.withResolvers<UserDto>();
  const root = createRootStore(
    createSyntheticApi(() => {
      return request.promise;
    }),
  );
  let completed = false;
  const pending = root.dispatch('users/LoadAction').then(() => {
    completed = true;
  });

  expect(root.state.user.status).toBe('loading');

  await Promise.resolve();

  expect(completed).toBe(false);

  request.resolve(userDto);

  await pending;

  expect(root.state.user.data).toEqual(user);

  expect(root.state.user.status).toBe('ready');
});

test('request rejection reaches a global alert through nested dispatch', async () => {
  const root = createRootStore(
    createSyntheticApi(() => {
      return Promise.reject(new Error('Offline'));
    }),
  );

  await root.dispatch('users/LoadAction');

  expect(root.state.user.status).toBe('error');

  expect(root.state.alert).toEqual({
    type: 'error',
    message: 'Could not load user',
  });

  const alert = root.state.alert;

  await root.dispatch('users/SetEmailAction', { email: user.email });

  expect(root.state.alert).toBe(alert);

  expect(root.state.user.errors).toEqual([
    {
      code: 'USER_LOAD_FAILED',
      message: 'Could not load user',
      path: [],
    },
  ]);
});

test('retry clears the feature error and can succeed', async () => {
  let failed = true;
  const root = createRootStore(
    createSyntheticApi(async () => {
      if (failed) {
        throw new Error('Offline');
      }

      return userDto;
    }),
  );

  await root.dispatch('users/LoadAction');

  failed = false;

  await root.dispatch('users/LoadAction');

  expect(root.state.user.errors).toEqual([]);

  expect(root.state.user.data).toEqual(user);
});

test('root instances do not share state', async () => {
  const first = createRootStore(
    createSyntheticApi(async () => {
      return userDto;
    }),
  );
  const second = createRootStore(
    createSyntheticApi(async () => {
      return userDto;
    }),
  );

  await first.dispatch('users/SetEmailAction', { email: user.email });

  expect(second.state.user.email).toBe('');
});

test('mapper failure exits loading and reaches the global UI alert', async () => {
  const api = createApiClient<Paths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      return Response.json(null);
    },
  });
  const root = createRootStore(api);

  await root.dispatch('users/LoadAction');

  expect(root.state.user.status).toBe('error');

  expect(root.state.alert).toEqual({
    type: 'error',
    message: 'Could not load user',
  });

  expect(root.state.user.errors).toEqual([
    {
      code: 'USER_LOAD_FAILED',
      message: 'Could not load user',
      path: [],
    },
  ]);
});

test('store onError logs a formatted module and stage with failure context', async () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});

  try {
    const root = createRootStore(
      createSyntheticApi(async () => {
        return userDto;
      }),
    );

    // @ts-expect-error exercise runtime reporting for an untyped dispatch caller
    await root.dispatch('invalid');

    expect(output).toHaveBeenCalledExactlyOnceWith(
      '❗ %c%s',
      'color:red;font-weight:bold',
      '[functional-core/store] [dispatch] Store operation failed',
      {
        kind: 'dispatch',
        path: 'invalid',
        error: expect.any(TypeError),
      },
    );
  } finally {
    output.mockRestore();
  }
});

test('direct dispatch still sends a request during the UI countdown', async () => {
  const request = vi.fn(async () => {
    return userDto;
  });
  const api = createSyntheticApi(request);
  const retry = createRetryManager();
  const root = createRootStore(api, retry);

  await root.dispatch('users/SetEmailAction', { email: 'limit@example.test' });

  await root.dispatch('users/LoadAction');

  expect(retry.remaining(loadUser)).toBeGreaterThan(0);

  await root.dispatch('users/SetEmailAction', { email: user.email });

  await root.dispatch('users/LoadAction');

  expect(root.state.user.status).toBe('ready');

  expect(request).toHaveBeenCalledTimes(1);
});
