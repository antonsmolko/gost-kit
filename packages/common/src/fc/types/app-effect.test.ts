import { expect, expectTypeOf, test } from 'vitest';
import { createApiClient, defineApiOperation } from '../../api';
import { createApiEffectFor } from '../../api/domain/fc/effect';
import { createApiEffector } from '../../api/domain/fc/effector';
import { effecting } from '../lib/effecting';
import type { AppEffect } from './app-effect';
import type { Effector } from './effector';
import type { TestPaths } from '../../api/types/api-client.test';

type Action = { type: 'Loaded'; payload: string } | { type: 'SignedOut' };

const createApiEffect = createApiEffectFor<TestPaths, Action>();
const operation = defineApiOperation<TestPaths>();
const load = operation({
  method: 'get',
  url: '/users/{id}',
  mapResponse: (dto) => {
    return dto?.name ?? '';
  },
});
const logout = operation({
  method: 'delete',
  url: '/empty',
});
const defaultError = {
  code: 'REQUEST',
  message: 'Request failed',
  path: [],
};

test('one API effector runs differently typed operations in the same AppEffect', async () => {
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async (request) => {
      return request.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : Response.json({
            id: 1,
            name: 'Ada',
          });
    },
  });
  const effector: Effector<Action, AppEffect> = effecting(
    createApiEffector<TestPaths, Action>(api),
  );
  const first: AppEffect = createApiEffect(load, {
    params: { path: { id: 1 } },
    defaultError,
    onSuccess: (name) => {
      expectTypeOf(name).toEqualTypeOf<string>();

      return {
        action: 'root/Loaded',
        payload: name,
      };
    },
  });
  const second: AppEffect = createApiEffect(logout, {
    defaultError,
    onSuccess: (data) => {
      expectTypeOf(data).toEqualTypeOf<undefined>();

      return { action: 'root/SignedOut' };
    },
  });
  const dispatched: unknown[] = [];
  const dispatch: Parameters<typeof effector>[1] = async (...[action]) => {
    dispatched.push(action);
  };

  await effector(first, dispatch);
  await effector(second, dispatch);

  expect(dispatched).toEqual([
    {
      action: 'root/Loaded',
      payload: 'Ada',
    },
    { action: 'root/SignedOut' },
  ]);
});

export const checkEffectTypes = () => {
  const foreign = defineApiOperation<Pick<TestPaths, '/empty'>>()({
    method: 'delete',
    url: '/empty',
  });

  // @ts-expect-error The bound factory rejects operations from another schema.
  createApiEffect(foreign, { defaultError });
  // @ts-expect-error The endpoint requires its path parameter.
  createApiEffect(load, { defaultError });

  const unknownAction = { action: 'root/Unknown' } as const;
  const wrongPayload = {
    action: 'root/Loaded',
    payload: 42,
  } as const;

  createApiEffect(logout, {
    defaultError,
    // @ts-expect-error Callback actions must belong to this application.
    onSuccess: () => {
      return unknownAction;
    },
  });
  createApiEffect(logout, {
    defaultError,
    // @ts-expect-error Loaded requires a string payload.
    onError: () => {
      return wrongPayload;
    },
  });
};
