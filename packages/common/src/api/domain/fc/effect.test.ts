import { describe, expect, expectTypeOf, test, vi } from 'vitest';
import {
  createApiClient,
  responsePipeline,
  type ApiOperationDefinition,
} from '../..';
import type { AppError } from '../../../app-error';
import { define } from '../../../fc';
import type { TestPaths, TestUser } from '../../types/api-client.test';
import { createApiEffect, type ApiEffect } from './effect';
import { createApiEffector } from './effector';

describe('effect creation', () => {
  const fallback: AppError = {
    code: 'LOAD',
    message: 'Failed',
    path: [],
  };
  const operation = define.operation<TestPaths>()({
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline.map((dto) => {
      return { label: dto.name };
    }),
  });

  type SuccessAction = { type: 'LoadedAction'; payload: { label: string } };
  type ErrorAction = { type: 'FailedAction'; payload: { errors: AppError[] } };

  const checkTypes = () => {
    const effect = createApiEffect(operation, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess: (user) => {
        expectTypeOf(user).toEqualTypeOf<{ label: string }>();

        return {
          action: 'root/LoadedAction' as const,
          payload: { label: user.label },
        };
      },
      onError: (errors) => {
        return {
          action: 'root/FailedAction' as const,
          payload: { errors },
        };
      },
    });
    const rootEffect: ApiEffect<TestPaths, SuccessAction | ErrorAction> =
      effect;

    const options = {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      signal: new AbortController().signal,
    };

    // @ts-expect-error Only the store supplies the effect signal.
    createApiEffect(operation, options);

    const manual: typeof rootEffect = {
      ...effect,
      // @ts-expect-error Manual effects cannot override the store signal either.
      signal: options.signal,
    };

    void manual;

    // @ts-expect-error missing required body
    createApiEffect(operation, {
      params: { path: { id: 1 } },
      defaultError: fallback,
    });

    createApiEffect(operation, {
      // @ts-expect-error wrong path param
      params: { path: { id: 'one' } },
      body: { name: 'Ada' },
      defaultError: fallback,
    });

    // @ts-expect-error missing params
    createApiEffect(operation, {
      body: { name: 'Ada' },
      defaultError: fallback,
    });

    createApiEffect(operation, {
      // @ts-expect-error no route override
      method: 'get',
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
    });

    createApiEffect(operation, {
      // @ts-expect-error no operation override
      operation,
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
    });

    createApiEffect(operation, {
      // @ts-expect-error JSON-only
      parseAs: 'text',
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
    });

    createApiEffect(operation, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      // @ts-expect-error mapped callback receives domain, not DTO
      onSuccess: (_dto: TestUser) => {
        return {
          action: 'root/LoadedAction' as const,
          payload: { label: '' },
        };
      },
    });

    const wrongAction = createApiEffect(operation, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess: () => {
        return { action: 'root/WrongAction' };
      },
    });
    // @ts-expect-error RootAction validation
    const invalid: ApiEffect<TestPaths, SuccessAction | ErrorAction> =
      wrongAction;
    const other = define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.map((dto) => {
        return dto.id;
      }),
    });
    const otherEffect = createApiEffect(other, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess: (id) => {
        expectTypeOf(id).toEqualTypeOf<number>();

        return {
          action: 'root/LoadedAction' as const,
          payload: { label: String(id) },
        };
      },
    });
    const otherResult: ApiEffect<TestPaths, SuccessAction | ErrorAction> =
      otherEffect;

    type QueryPaths = {
      '/search': {
        get: {
          parameters: { query: { term: string } };
          responses: { 200: { content: { 'application/json': string[] } } };
        };
      };
    };

    const queryOperation = define.operation<QueryPaths>()({
      method: 'get',
      url: '/search',
    });

    createApiEffect(queryOperation, {
      params: { query: { term: 'Ada' } },
      defaultError: fallback,
    });

    // @ts-expect-error required query
    createApiEffect(queryOperation, { defaultError: fallback });

    createApiEffect(operation, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      // @ts-expect-error callbacks must return an action discriminator
      onSuccess: () => {
        return { action: 'wrong' };
      },
    });

    const asyncOperation = define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.map(async (dto) => {
        return { label: dto.name };
      }),
    });

    createApiEffect(asyncOperation, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess: (user) => {
        expectTypeOf(user).toEqualTypeOf<{ label: string }>();

        return {
          action: 'root/LoadedAction' as const,
          payload: { label: user.label },
        };
      },
    });

    return [rootEffect, invalid, otherResult];
  };

  test('factory describes one effect without executing mapper or callbacks', () => {
    const mapResponse = vi.fn((dto: TestUser) => {
      return { label: dto.name };
    });
    const load = define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.map(mapResponse),
    });
    const onSuccess = vi.fn(() => {
      return {
        action: 'root/LoadedAction' as const,
        payload: { label: 'Ada' },
      };
    });
    const onError = vi.fn(() => {
      return {
        action: 'root/FailedAction' as const,
        payload: { errors: [] },
      };
    });
    const effect = createApiEffect(load, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess,
      onError,
    });

    expect(effect).toEqual({
      type: 'ApiEffect',
      operation: load,
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess,
      onError,
    });

    expect(effect.operation).toBe(load);

    expect(mapResponse).not.toHaveBeenCalled();

    expect(onSuccess).not.toHaveBeenCalled();

    expect(onError).not.toHaveBeenCalled();
  });

  test('type assertions are checked by tsc', () => {
    expect(checkTypes).toBeTypeOf('function');
  });
});

describe('request and response types', () => {
  type Action = { type: 'DoneAction' };

  const checkEffectTypes = () => {
    const fallback = {
      code: 'FAILED',
      message: 'Failed',
      path: [],
    };
    const postOperation = define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
    });
    const emptyOperation = define.operation<TestPaths>()({
      method: 'delete',
      url: '/empty',
    });

    const post: ApiEffect<TestPaths, Action> = createApiEffect(postOperation, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError: fallback,
      onSuccess: (data) => {
        expectTypeOf(data).toEqualTypeOf<TestUser>();

        return { action: 'root/DoneAction' };
      },
    });
    const empty: ApiEffect<TestPaths, Action> = createApiEffect(
      emptyOperation,
      {
        defaultError: fallback,
        onSuccess: (data) => {
          expectTypeOf(data).toEqualTypeOf<undefined>();

          return { action: 'root/DoneAction' };
        },
      },
    );
    const handler = createApiEffector<TestPaths, Action>(
      createApiClient<TestPaths>({ baseUrl: 'https://example.test' }),
    );

    void handler.ApiEffect({
      effect: empty,
      dispatch: async () => {},
    });

    void handler.ApiEffect({
      // @ts-expect-error effect type is not supported by this handler
      effect: { type: 'OtherEffect' },
      dispatch: async () => {},
    });

    // @ts-expect-error required body must not disappear in effect union
    const missingBody: ApiEffect<TestPaths, Action> = {
      type: 'ApiEffect',
      operation: postOperation,
      params: { path: { id: 1 } },
      defaultError: fallback,
    };

    void handler.ApiEffect({
      // @ts-expect-error an API effect must carry its operation
      effect: {
        type: 'ApiEffect',
        params: { path: { id: 1 } },
        body: { name: 'Ada' },
        defaultError: fallback,
      },
      dispatch: async () => {},
    });

    type OtherPaths = {
      '/other': {
        get: {
          responses: { 200: { content: { 'application/json': string } } };
        };
      };
    };

    const other = define.operation<OtherPaths>()({
      method: 'get',
      url: '/other',
    });
    const otherEffect = createApiEffect(other, { defaultError: fallback });

    // @ts-expect-error effect must belong to the client schema
    const foreign: ApiEffect<TestPaths, Action> = otherEffect;

    return [post, empty, missingBody, foreign];
  };

  test('effect type assertions are checked by tsc', () => {
    expect(checkEffectTypes).toBeTypeOf('function');
  });
});

describe('operation unions', () => {
  type Paths = {
    '/search': {
      get: {
        parameters: { query: { term: string } };
        responses: { 200: { content: { 'application/json': string[] } } };
      };
    };
    '/status': {
      get: { responses: { 200: { content: { 'application/json': boolean } } } };
    };
  };
  type Action = { type: 'DoneAction' };

  const fallback = {
    code: 'FAILED',
    message: 'Failed',
    path: [],
  };

  const checkUnionTypes = (search: boolean) => {
    const definition: ApiOperationDefinition<Paths> = search
      ? {
          method: 'get',
          url: '/search',
        }
      : {
          method: 'get',
          url: '/status',
        };
    const operation = define.operation<Paths>()(definition);

    const handler = createApiEffector<Paths, Action>(
      createApiClient<Paths>({ baseUrl: 'https://example.test' }),
    );

    void handler.ApiEffect({
      // @ts-expect-error manually constructed unresolved route must not bypass query enforcement
      effect: {
        type: 'ApiEffect',
        operation,
        defaultError: fallback,
      },
      dispatch: async () => {},
    });

    if (operation.url === '/search') {
      // @ts-expect-error narrowed route still requires query
      createApiEffect(operation, { defaultError: fallback });

      const effect = createApiEffect(operation, {
        params: { query: { term: 'Ada' } },
        defaultError: fallback,
      });

      void handler.ApiEffect({
        effect,
        dispatch: async () => {},
      });
    } else {
      const effect = createApiEffect(operation, { defaultError: fallback });

      void handler.ApiEffect({
        effect,
        dispatch: async () => {},
      });
    }
  };

  test('concrete routes retain required endpoint options', () => {
    expect(checkUnionTypes).toBeTypeOf('function');
  });
});

describe('schema-bound effect creation', () => {
  const loadUser = define.operation<TestPaths>()({
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline.map((dto: TestUser) => {
      return { label: dto.name };
    }),
  });
  const defaultError = {
    code: 'LOAD',
    message: 'Load failed',
    path: [],
  };

  test('uses the original operation object', () => {
    const effect = createApiEffect(loadUser, {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError,
    });

    expect(effect.operation).toBe(loadUser);
  });

  const checkTypes = () => {
    const effect: ApiEffect<TestPaths, { type: 'Done'; payload: string }> =
      createApiEffect(loadUser, {
        params: { path: { id: 1 } },
        body: { name: 'Ada' },
        defaultError,
        onSuccess: ({ label }) => {
          expectTypeOf(label).toEqualTypeOf<string>();

          return {
            action: 'root/Done',
            payload: label,
          };
        },
      });

    define.operation<TestPaths>()({
      method: 'post',
      // @ts-expect-error unknown route
      url: '/users/{userId}',
    });

    const validOptions = {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
      defaultError,
    };

    const optionsWithoutBody = {
      params: validOptions.params,
      defaultError,
    };

    // @ts-expect-error POST requires a body.
    createApiEffect(loadUser, optionsWithoutBody);

    return effect;
  };

  test('checks the route, request and callback types', () => {
    expect(checkTypes).toBeTypeOf('function');
  });
});
