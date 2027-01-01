import { describe, expect, expectTypeOf, test, vi } from 'vitest';
import {
  createRetryManager,
  createApiClient,
  responsePipeline,
  type ApiFailure,
} from '../..';
import type { AppError } from '../../../app-error';
import {
  define,
  effecting,
  type DispatchAction,
  type Trigger,
  type Effector,
} from '../../../fc';
import type { Nlx } from '../../../types';
import type { TestPaths, TestUser } from '../../types/api-client.test';
import { createApiEffect, type ApiEffect } from './effect';
import { createApiEffector } from './effector';

describe('shared API failure hook', () => {
  const fallback: AppError = {
    code: 'LOAD_FAILED',
    message: 'Load failed',
    path: [],
  };

  test.each([undefined, true, false])(
    'exposes auth=%s without changing request headers or body',
    async (auth) => {
      const operation = define.operation<TestPaths>()({
        method: 'post',
        url: '/users/{id}',
        auth,
      });
      const requests: Request[] = [];
      const failures: ApiFailure[] = [];
      const mapped = [
        {
          code: 'INVALID_SESSION',
          message: 'Expired',
          path: [],
        },
      ];
      const onApiFailure = vi.fn(() => {
        return undefined;
      });
      const api = createApiClient<TestPaths>({
        baseUrl: 'https://example.test',
        fetch: async (request) => {
          requests.push(request);

          return new Response(null, { status: 401 });
        },
        mapErrors: () => {
          return mapped;
        },
        onFailure: (failure) => {
          failures.push(failure);
        },
      });
      const dispatch = vi.fn(async () => {});

      await createApiEffector<TestPaths, Trigger>(api, {
        onApiFailure,
      }).ApiEffect({
        effect: createApiEffect(operation, {
          params: { path: { id: 1 } },
          body: { name: 'Ada' },
          defaultError: fallback,
          onError: () => {
            return { action: 'root/Failed' };
          },
        }),
        dispatch,
      });

      expect(onApiFailure).toHaveBeenCalledExactlyOnceWith({
        operation,
        failure: {
          kind: 'http',
          status: 401,
          errors: mapped,
        },
      });

      expect(failures).toEqual([
        {
          kind: 'http',
          status: 401,
          errors: mapped,
        },
      ]);

      expect(dispatch).toHaveBeenCalledExactlyOnceWith({
        action: 'root/Failed',
      });

      expect(requests[0]?.headers.has('auth')).toBe(false);

      expect(await requests[0]?.json()).toEqual({ name: 'Ada' });
    },
  );

  test('success does not call the failure hook', async () => {
    const onApiFailure = vi.fn();
    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        return Response.json({
          id: 1,
          name: 'Ada',
        });
      },
    });

    await createApiEffector<TestPaths, Trigger>(api, {
      onApiFailure,
    }).ApiEffect({
      effect: createApiEffect(
        define.operation<TestPaths>()({
          method: 'get',
          url: '/interface',
        }),
        {
          defaultError: fallback,
        },
      ),
      dispatch: async () => {},
    });

    expect(onApiFailure).not.toHaveBeenCalled();
  });

  test.each(['network', 'aborted'] as const)(
    'delivers %s failures to the shared hook and local callback',
    async (kind) => {
      const operation = define.operation<TestPaths>()({
        method: 'get',
        url: '/interface',
      });
      const onApiFailure = vi.fn(() => {
        return { action: 'root/ObserveFailure' as const };
      });
      const onError = vi.fn(() => {
        return { action: 'root/Failed' as const };
      });
      const api = createApiClient<TestPaths>({
        baseUrl: 'https://example.test',
        fetch: async () => {
          throw kind === 'network'
            ? new TypeError('Offline')
            : new DOMException('Cancelled', 'AbortError');
        },
      });
      const dispatch = vi.fn(async () => {});
      const failure = {
        kind,
        errors: [],
      };

      await createApiEffector<TestPaths, Trigger>(api, {
        onApiFailure,
      }).ApiEffect({
        effect: createApiEffect(operation, {
          defaultError: fallback,
          onError,
        }),
        dispatch,
      });

      expect(onApiFailure).toHaveBeenCalledExactlyOnceWith({
        operation,
        failure,
      });

      expect(onError).toHaveBeenCalledExactlyOnceWith([fallback], failure);

      expect(dispatch).toHaveBeenCalledTimes(2);

      expect(dispatch).toHaveBeenNthCalledWith(1, {
        action: 'root/ObserveFailure',
      });

      expect(dispatch).toHaveBeenNthCalledWith(2, { action: 'root/Failed' });
    },
  );

  test.each(['http', 'contract'] as const)(
    'dispatches the hook action and rejects the original %s failure without local onError',
    async (kind) => {
      const onApiFailure = vi.fn(() => {
        return { action: 'root/Failed' as const };
      });
      const errors = [fallback];
      const operation = define.operation<TestPaths>()({
        method: 'get',
        url: '/interface',
        response: responsePipeline.validate(() => {
          return errors;
        }),
      });
      const api = createApiClient<TestPaths>({
        baseUrl: 'https://example.test',
        fetch: async () => {
          if (kind === 'http') {
            return new Response(null, { status: 401 });
          }

          return Response.json({
            id: 1,
            name: 'Ada',
          });
        },
      });
      const dispatch = vi.fn(async () => {});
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

      await expect(
        createApiEffector<TestPaths, Trigger>(api, { onApiFailure }).ApiEffect({
          effect: createApiEffect(operation, { defaultError: fallback }),
          dispatch,
        }),
      ).rejects.toEqual(failure);

      expect(onApiFailure).toHaveBeenCalledExactlyOnceWith({
        operation,
        failure,
      });

      expect(dispatch).toHaveBeenCalledExactlyOnceWith({
        action: 'root/Failed',
      });
    },
  );
});

describe('dispatch and failure handling', () => {
  type SuccessAction = { type: 'LoadedAction'; payload: { name: string } };
  type ErrorAction = { type: 'FailedAction'; payload: { errors: AppError[] } };
  type TestAction = SuccessAction | ErrorAction;

  const fallback: AppError = {
    code: 'LOAD_FAILED',
    message: 'Could not load user',
    path: [],
  };
  const action: DispatchAction<TestAction> = {
    action: 'root/LoadedAction' as const,
    payload: { name: 'Ada' },
  };
  const operation = define.operation<TestPaths>()({
    method: 'post',
    url: '/users/{id}',
  });
  const effect = createApiEffect(operation, {
    params: { path: { id: 1 } },
    body: { name: 'Ada' },
    defaultError: fallback,
    onSuccess: (user) => {
      return {
        action: 'root/LoadedAction' as const,
        payload: { name: user.name },
      };
    },
    onError: (errors) => {
      return {
        action: 'root/FailedAction' as const,
        payload: { errors },
      };
    },
  });
  const setup = (response: Response, mapErrors?: () => AppError[]) => {
    return createApiEffector<TestPaths, TestAction>(
      createApiClient<TestPaths>({
        baseUrl: 'https://example.test',
        fetch: async () => {
          return response;
        },
        mapErrors,
      }),
    );
  };

  test('handler composes with effecting and dispatches the typed success action', async () => {
    const dispatch = vi.fn(async () => {});
    const effector = effecting<
      TestAction,
      ApiEffect<TestPaths, TestAction>,
      readonly [ReturnType<typeof setup>]
    >(
      setup(
        Response.json({
          id: 1,
          name: 'Ada',
        }),
      ),
    );

    await effector(effect, dispatch);

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/LoadedAction',
      payload: action.payload,
    });
  });

  test('request errors dispatch defaultError, preserving failure classification', async () => {
    const dispatch = vi.fn(async () => {});
    const onError = vi.fn(effect.onError);

    await setup(new Response(null, { status: 503 })).ApiEffect({
      effect: {
        ...effect,
        onError,
      },
      dispatch,
    });

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/FailedAction',
      payload: {
        errors: [fallback],
      },
    });

    expect(onError).toHaveBeenCalledWith([fallback], {
      kind: 'http',
      status: 503,
      errors: [],
    });
  });

  test('mapped AppErrors replace the fallback', async () => {
    const errors: AppError[] = [
      {
        code: 'NAME',
        message: 'Invalid name',
        path: ['name'],
      },
    ];
    const dispatch = vi.fn(async () => {});

    await setup(new Response(null, { status: 422 }), () => {
      return errors;
    }).ApiEffect({
      effect,
      dispatch,
    });

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/FailedAction',
      payload: {
        errors,
      },
    });
  });

  test('missing onSuccess skips dispatch and missing onError rejects the failure', async () => {
    const dispatch = vi.fn(async () => {});

    await setup(
      Response.json({
        id: 1,
        name: 'Ada',
      }),
    ).ApiEffect({
      effect: {
        ...effect,
        onSuccess: undefined,
      },
      dispatch,
    });

    expect(dispatch).not.toHaveBeenCalled();

    await expect(
      setup(new Response(null, { status: 401 })).ApiEffect({
        effect: {
          ...effect,
          onError: undefined,
        },
        dispatch,
      }),
    ).rejects.toEqual({
      kind: 'http',
      status: 401,
      errors: [],
    });
  });

  test('success callback errors propagate without invoking onError', async () => {
    const error = new Error('Callback failed');
    const onError = vi.fn(effect.onError);

    await expect(
      setup(
        Response.json({
          id: 1,
          name: 'Ada',
        }),
      ).ApiEffect({
        effect: {
          ...effect,
          onSuccess: () => {
            throw error;
          },
          onError,
        },
        dispatch: async () => {},
      }),
    ).rejects.toBe(error);

    expect(onError).not.toHaveBeenCalled();
  });

  test('error callback errors propagate exactly once', async () => {
    const error = new Error('Callback failed');
    const onError = vi.fn(() => {
      throw error;
    });

    await expect(
      setup(new Response(null, { status: 500 })).ApiEffect({
        effect: {
          ...effect,
          onError,
        },
        dispatch: async () => {},
      }),
    ).rejects.toBe(error);

    expect(onError).toHaveBeenCalledTimes(1);
  });

  test('dispatch errors are not reclassified as request failures', async () => {
    const error = new Error('Dispatch failed');
    const onError = vi.fn(effect.onError);
    const dispatch = vi.fn(async () => {
      throw error;
    });

    await expect(
      setup(
        Response.json({
          id: 1,
          name: 'Ada',
        }),
      ).ApiEffect({
        effect: {
          ...effect,
          onError,
        },
        dispatch,
      }),
    ).rejects.toBe(error);

    expect(onError).not.toHaveBeenCalled();

    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  test('client implementation exceptions propagate without invoking onError', async () => {
    const error = new Error('Client bug');
    const onError = vi.fn(effect.onError);
    const handler = createApiEffector<TestPaths, TestAction>({
      request: async () => {
        throw error;
      },
    });

    await expect(
      handler.ApiEffect({
        effect: {
          ...effect,
          onError,
        },
        dispatch: async () => {},
      }),
    ).rejects.toBe(error);

    expect(onError).not.toHaveBeenCalled();
  });

  test('handler waits for the nested action dispatch', async () => {
    const completed = Promise.withResolvers<void>();
    let finished = false;
    const pending = setup(
      Response.json({
        id: 1,
        name: 'Ada',
      }),
    )
      .ApiEffect({
        effect,
        dispatch: () => {
          return completed.promise;
        },
      })
      .then(() => {
        finished = true;
      });

    await Promise.resolve();

    expect(finished).toBe(false);

    completed.resolve();

    await pending;

    expect(finished).toBe(true);
  });

  test('effect callbacks and fallback metadata never reach the injected client', async () => {
    const error = new Error('Stop after recording');
    const request = vi.fn(async () => {
      throw error;
    });
    const handler = createApiEffector<TestPaths, TestAction>({
      request,
    });

    await expect(
      handler.ApiEffect({
        effect,
        dispatch: async () => {},
      }),
    ).rejects.toBe(error);

    expect(request).toHaveBeenCalledExactlyOnceWith('post', '/users/{id}', {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
    });
  });
});

describe('operation execution', () => {
  const fallback: AppError = {
    code: 'LOAD',
    message: 'Could not load',
    path: [],
  };

  type SuccessAction = { type: 'LoadedAction'; payload: { label: string } };
  type ErrorAction = {
    type: 'FailedAction';
    payload: { errors: AppError[]; failure: ApiFailure };
  };
  type Action = SuccessAction | ErrorAction;

  const request = {
    params: { path: { id: 1 } },
    body: { name: 'Ada' },
    defaultError: fallback,
  };
  const onError = (
    errors: AppError[],
    failure: ApiFailure,
  ): DispatchAction<Action> => {
    return {
      action: 'root/FailedAction' as const,
      payload: {
        errors,
        failure,
      },
    };
  };
  const setup = <TData>(
    mapResponse: (dto: TestUser) => TData,
    fetch: typeof globalThis.fetch = async () => {
      return Response.json({
        id: 1,
        name: 'Ada',
      });
    },
    mapErrors?: () => AppError[],
  ) => {
    const operation = define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.map(mapResponse),
    });
    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch,
      mapErrors,
    });

    return {
      operation,
      api,
      handler: createApiEffector<TestPaths, Action>(api),
    };
  };

  test('shared effector maps DTO and dispatches a domain action without leaking effect metadata', async () => {
    const seen: Request[] = [];
    const { operation, handler, api } = setup(
      (dto) => {
        return { label: dto.name.toUpperCase() };
      },
      async (input, init) => {
        // createApiClient calls fetch with a Request; it must contain only HTTP options.
        expect(init).toBeUndefined();

        expect(input).toBeInstanceOf(Request);

        seen.push(new Request(input));

        return Response.json({
          id: 1,
          name: 'Ada',
        });
      },
    );
    const invoke = vi.spyOn(api, 'request');
    const dispatch = vi.fn(async () => {});
    const effect = createApiEffect(operation, {
      ...request,
      onSuccess: (user) => {
        return {
          action: 'root/LoadedAction' as const,
          payload: { label: user.label },
        };
      },
    });
    const effector = effecting<
      Action,
      ApiEffect<TestPaths, Action>,
      readonly [typeof handler]
    >(handler);

    await effector(effect, dispatch);

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/LoadedAction',
      payload: {
        label: 'ADA',
      },
    });

    expect(invoke).toHaveBeenCalledExactlyOnceWith('post', '/users/{id}', {
      params: { path: { id: 1 } },
      body: { name: 'Ada' },
    });

    expect(seen[0].url).toBe('https://example.test/users/1');

    expect(await seen[0].json()).toEqual({ name: 'Ada' });
  });

  test('dispatches all validation errors and skips mapping and success', async () => {
    const errors: AppError[] = [
      {
        code: 'TYPE',
        message: 'Expected number',
        path: ['id'],
      },
      {
        code: 'TYPE',
        message: 'Expected string',
        path: ['name'],
      },
    ];
    const validate = vi.fn(() => {
      return errors;
    });
    const map = vi.fn(async (dto: TestUser) => {
      return { label: dto.name };
    });
    const operation = define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.validate(validate).map(map),
    });
    const onFailure = vi.fn();
    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        return Response.json({
          id: 'invalid',
          name: 42,
        });
      },
      onFailure,
    });
    const handler = createApiEffector<TestPaths, Action>(api);
    const dispatch = vi.fn(async () => {});
    const success = vi.fn((data: Awaited<ReturnType<typeof map>>) => {
      return {
        action: 'root/LoadedAction' as const,
        payload: { label: data.label },
      };
    });
    const observe = vi.fn(onError);
    const failure = {
      kind: 'contract',
      errors,
    };

    await handler.ApiEffect({
      effect: createApiEffect(operation, {
        ...request,
        onSuccess: (data) => {
          expectTypeOf(data).toEqualTypeOf<{ label: string }>();

          return success(data);
        },
        onError: observe,
      }),
      dispatch,
    });

    expect(validate).toHaveBeenCalledExactlyOnceWith({
      id: 'invalid',
      name: 42,
    });

    expect(observe).toHaveBeenCalledExactlyOnceWith(errors, failure);

    expect(observe.mock.calls[0][0]).toBe(errors);

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/FailedAction',
      payload: {
        errors,
        failure,
      },
    });

    expect(map).not.toHaveBeenCalled();

    expect(success).not.toHaveBeenCalled();

    expect(onFailure).not.toHaveBeenCalled();

    await expect(
      handler.ApiEffect({
        effect: createApiEffect(operation, request),
        dispatch,
      }),
    ).rejects.toEqual(failure);

    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  test.each(['sync', 'async'] as const)(
    '%s mapper failure reaches onError with contract kind and defaultError',
    async (mode) => {
      const problem = new Error('Unexpected DTO');
      const mapper = vi.fn((_dto: TestUser) => {
        if (mode === 'async') {
          return Promise.reject(problem);
        }
        throw problem;
      });
      const mapErrors = vi.fn(() => {
        return [];
      });
      const { operation, handler } = setup(mapper, undefined, mapErrors);
      const success = vi.fn(() => {
        return {
          action: 'root/LoadedAction' as const,
          payload: { label: '' },
        };
      });
      const dispatch = vi.fn(async () => {});

      await handler.ApiEffect({
        effect: createApiEffect(operation, {
          ...request,
          onSuccess: success,
          onError,
        }),
        dispatch,
      });

      expect(dispatch).toHaveBeenCalledExactlyOnceWith({
        action: 'root/FailedAction',
        payload: {
          errors: [fallback],
          failure: {
            kind: 'contract',
            errors: [],
          },
        },
      });

      expect(success).not.toHaveBeenCalled();

      expect(mapErrors).not.toHaveBeenCalled();
    },
  );

  test('mapper executes without onSuccess and rejects failure without onError', async () => {
    const mapper = vi.fn((_dto: TestUser) => {
      throw new Error('Unexpected DTO');
    });
    const { operation, handler } = setup(mapper);
    const dispatch = vi.fn(async () => {});

    await handler.ApiEffect({
      effect: createApiEffect(operation, {
        ...request,
        onError,
      }),
      dispatch,
    });

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/FailedAction',
      payload: {
        errors: [fallback],
        failure: {
          kind: 'contract',
          errors: [],
        },
      },
    });

    await expect(
      handler.ApiEffect({
        effect: createApiEffect(operation, request),
        dispatch,
      }),
    ).rejects.toEqual({
      kind: 'contract',
      errors: [],
    });

    expect(mapper).toHaveBeenCalledTimes(2);
  });

  test.each(['http', 'network', 'aborted', 'contract'] as const)(
    '%s client failure skips the response pipeline and preserves classification',
    async (kind) => {
      const mapper = vi.fn((dto: TestUser) => {
        return dto;
      });
      const validate = vi.fn(() => {
        return [fallback];
      });
      const operation = define.operation<TestPaths>()({
        method: 'post',
        url: '/users/{id}',
        response: responsePipeline.validate(validate).map(mapper),
      });
      const api = createApiClient<TestPaths>({
        baseUrl: 'https://example.test',
        fetch: async () => {
          if (kind === 'network') {
            throw new TypeError('Offline');
          }

          if (kind === 'aborted') {
            throw new DOMException('Cancelled', 'AbortError');
          }

          if (kind === 'contract') {
            return new Response('null', {
              headers: { 'Content-Type': 'text/plain' },
            });
          }

          return new Response(null, { status: 401 });
        },
      });
      const handler = createApiEffector<TestPaths, Action>(api);
      const dispatch = vi.fn(async () => {});

      await handler.ApiEffect({
        effect: createApiEffect(operation, {
          ...request,
          onError,
        }),
        dispatch,
      });

      expect(validate).not.toHaveBeenCalled();

      expect(mapper).not.toHaveBeenCalled();

      expect(dispatch).toHaveBeenCalledExactlyOnceWith({
        action: 'root/FailedAction',
        payload: {
          errors: [fallback],
          failure: {
            kind,
            ...(kind === 'http'
              ? { status: 401 }
              : kind === 'contract'
                ? { status: 200 }
                : {}),
            errors: [],
          },
        },
      });
    },
  );

  test('http AppErrors are retained instead of defaultError', async () => {
    const errors: AppError[] = [
      {
        code: 'EMAIL',
        message: 'Invalid email',
        path: ['email'],
      },
    ];
    const { operation, handler } = setup(
      (dto) => {
        return dto;
      },
      async () => {
        return new Response(null, { status: 422 });
      },
      () => {
        return errors;
      },
    );
    const dispatch = vi.fn(async () => {});

    await handler.ApiEffect({
      effect: createApiEffect(operation, {
        ...request,
        onError,
      }),
      dispatch,
    });

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/FailedAction',
      payload: {
        errors,
        failure: {
          kind: 'http',
          status: 422,
          errors,
        },
      },
    });
  });

  test('async mapper completes before success and dispatch is awaited', async () => {
    const events: string[] = [];
    const { operation, handler } = setup(async (dto) => {
      await Promise.resolve();

      events.push('mapped');

      return { label: dto.name };
    });

    await handler.ApiEffect({
      effect: createApiEffect(operation, {
        ...request,
        onSuccess: (user) => {
          events.push('success');

          return {
            action: 'root/LoadedAction' as const,
            payload: { label: user.label },
          };
        },
      }),
      dispatch: async () => {
        await Promise.resolve();

        events.push('dispatched');
      },
    });

    events.push('done');

    expect(events).toEqual(['mapped', 'success', 'dispatched', 'done']);
  });

  test.each(['success', 'error', 'dispatch'] as const)(
    '%s exception is not converted into a mapper failure',
    async (phase) => {
      const problem = new Error('Callback failed');
      const errors = vi.fn(onError);
      const { operation, handler } = setup(
        (dto) => {
          return { label: dto.name };
        },
        async () => {
          return phase === 'error'
            ? new Response(null, { status: 500 })
            : Response.json({
                id: 1,
                name: 'Ada',
              });
        },
      );

      await expect(
        handler.ApiEffect({
          effect: createApiEffect(operation, {
            ...request,
            onSuccess: (user) => {
              if (phase === 'success') {
                throw problem;
              }

              return {
                action: 'root/LoadedAction' as const,
                payload: { label: user.label },
              };
            },
            onError:
              phase === 'error'
                ? () => {
                    throw problem;
                  }
                : errors,
          }),
          dispatch: async () => {
            throw problem;
          },
        }),
      ).rejects.toBe(problem);

      expect(errors).not.toHaveBeenCalled();
    },
  );

  test('identity operations preserve null, 204 and HEAD undefined', async () => {
    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async (input) => {
        const req = new Request(input);

        return req.method === 'DELETE'
          ? new Response(null, { status: 204 })
          : req.method === 'HEAD'
            ? new Response(null)
            : Response.json(null);
      },
    });
    const get = define.operation<TestPaths>()({
      method: 'get',
      url: '/users/{id}',
    });
    const empty = define.operation<TestPaths>()({
      method: 'delete',
      url: '/empty',
    });
    const head = define.operation<TestPaths>()({
      method: 'head',
      url: '/head-json',
    });
    const handler = createApiEffector<TestPaths, Action>(api);
    const values: unknown[] = [];
    const done = (data: unknown): DispatchAction<Action> => {
      values.push(data);

      return {
        action: 'root/LoadedAction' as const,
        payload: { label: 'done' },
      };
    };
    const dispatch = async () => {};

    await handler.ApiEffect({
      effect: createApiEffect(get, {
        params: { path: { id: 1 } },
        defaultError: fallback,
        onSuccess: done,
      }),
      dispatch,
    });

    await handler.ApiEffect({
      effect: createApiEffect(empty, {
        defaultError: fallback,
        onSuccess: done,
      }),
      dispatch,
    });

    await handler.ApiEffect({
      effect: createApiEffect(head, {
        defaultError: fallback,
        onSuccess: done,
      }),
      dispatch,
    });

    expect(values).toEqual([null, undefined, undefined]);
  });

  const checkHandlerTypes = () => {
    const { operation, handler } = setup((dto) => {
      return { label: dto.name };
    });
    const effect = createApiEffect(operation, {
      ...request,
      onSuccess: (user) => {
        expectTypeOf(user).toEqualTypeOf<{ label: string }>();

        return {
          action: 'root/LoadedAction' as const,
          payload: { label: user.label },
        };
      },
    });

    void handler.ApiEffect({
      effect,
      dispatch: async () => {},
    });

    const invalid = createApiEffect(operation, {
      ...request,
      onSuccess: () => {
        return { action: 'root/OtherAction' };
      },
    });

    void handler.ApiEffect({
      // @ts-expect-error handler must enforce RootAction
      effect: invalid,
      dispatch: async () => {},
    });
  };

  test('direct handler type assertions are checked by tsc', () => {
    expect(checkHandlerTypes).toBeTypeOf('function');
  });

  test('successful mapper runs without success callback and skips dispatch', async () => {
    const mapper = vi.fn((dto: TestUser) => {
      return { label: dto.name };
    });
    const { operation, handler } = setup(mapper);
    const dispatch = vi.fn(async () => {});

    await handler.ApiEffect({
      effect: createApiEffect(operation, request),
      dispatch,
    });

    expect(mapper).toHaveBeenCalledExactlyOnceWith({
      id: 1,
      name: 'Ada',
    });

    expect(dispatch).not.toHaveBeenCalled();
  });

  test('mapper AbortError is a contract failure', async () => {
    const { operation, handler } = setup((_dto) => {
      throw new DOMException('Mapper failed', 'AbortError');
    });
    const dispatch = vi.fn(async () => {});

    await handler.ApiEffect({
      effect: createApiEffect(operation, {
        ...request,
        onError,
      }),
      dispatch,
    });

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      action: 'root/FailedAction',
      payload: {
        errors: [fallback],
        failure: {
          kind: 'contract',
          errors: [],
        },
      },
    });
  });

  test('unexpected API client rejection bypasses mapper and API callbacks', async () => {
    const mapper = vi.fn((dto: TestUser) => {
      return dto;
    });
    const { operation, handler, api } = setup(mapper);
    const problem = new Error('Client implementation failed');

    vi.spyOn(api, 'request').mockRejectedValueOnce(problem);

    const error = vi.fn(onError);

    await expect(
      handler.ApiEffect({
        effect: createApiEffect(operation, {
          ...request,
          onError: error,
        }),
        dispatch: async () => {},
      }),
    ).rejects.toBe(problem);

    expect(mapper).not.toHaveBeenCalled();

    expect(error).not.toHaveBeenCalled();
  });
});

describe('effects from the application schema', () => {
  type Paths = Pick<TestPaths, '/users/{id}'> & {
    '/auth/logout': {
      post: {
        requestBody: {
          content: { 'application/json': Record<string, never> };
        };
        responses: { 204: { content?: never } };
      };
    };
  };
  type AppAction =
    | { type: 'SessionLoaded'; payload: { label: string } }
    | { type: 'SignedOut' }
    | { type: 'Failed' };
  type NavigateEffect = { type: 'Navigate'; url: string };
  type AppEffect = ApiEffect<Paths, AppAction> | NavigateEffect;

  const defaultError = {
    code: 'API',
    message: 'Request failed',
    path: [],
  };
  const loadSession = define.operation<Paths>()({
    method: 'get',
    url: '/users/{id}',
    response: responsePipeline.map((dto: Nlx<TestUser>) => {
      return { label: dto?.name ?? '' };
    }),
  });
  const logout = define.operation<Paths>()({
    method: 'post',
    url: '/auth/logout',
  });

  test('one API effector dispatches mapped GET, empty POST and request failure results', async () => {
    let failLogout = false;
    const api = createApiClient<Paths>({
      baseUrl: 'https://example.test',
      fetch: async (request) => {
        if (request.method === 'GET') {
          return Response.json({
            id: 1,
            name: 'Ada',
          });
        }

        return new Response(null, { status: failLogout ? 503 : 204 });
      },
    });
    const navigation = define.effector<AppAction, NavigateEffect>({
      Navigate: async () => {},
    });
    const effector: Effector<AppAction, AppEffect> = effecting(
      createApiEffector<Paths, AppAction>(api),
      navigation,
    );
    const loadEffect: AppEffect = createApiEffect(loadSession, {
      params: { path: { id: 1 } },
      defaultError,
      onSuccess: (payload) => {
        expectTypeOf(payload).toEqualTypeOf<{ label: string }>();

        return {
          action: 'root/SessionLoaded',
          payload,
        };
      },
    });
    const logoutEffect: AppEffect = createApiEffect(logout, {
      body: {},
      defaultError,
      onSuccess: (data) => {
        expectTypeOf(data).toEqualTypeOf<undefined>();

        return { action: 'root/SignedOut' };
      },
      onError: () => {
        return { action: 'root/Failed' };
      },
    });
    const actions: unknown[] = [];
    const dispatch: Parameters<typeof effector>[1] = async (...[action]) => {
      actions.push(action);
    };

    await effector(loadEffect, dispatch);

    await effector(logoutEffect, dispatch);

    failLogout = true;

    await effector(logoutEffect, dispatch);

    expect(actions).toEqual([
      {
        action: 'root/SessionLoaded',
        payload: { label: 'Ada' },
      },
      { action: 'root/SignedOut' },
      { action: 'root/Failed' },
    ]);
  });

  const checkAppEffectTypes = () => {
    const foreignLogout = define.operation<Pick<Paths, '/auth/logout'>>()({
      method: 'post',
      url: '/auth/logout',
    });
    const invalidSchema = createApiEffect(foreignLogout, {
      body: {},
      defaultError,
    });
    const invalidAction = createApiEffect(logout, {
      body: {},
      defaultError,
      onError: () => {
        return { action: 'root/UnknownAction' };
      },
    });
    const invalidPayload = createApiEffect(logout, {
      body: {},
      defaultError,
      onSuccess: () => {
        return {
          action: 'root/SessionLoaded',
          payload: { label: 42 },
        };
      },
    });

    // @ts-expect-error Required body is checked by the effect factory.
    createApiEffect(logout, { defaultError });

    // @ts-expect-error An operation with the same path can belong to another schema.
    const foreign: AppEffect = invalidSchema;
    // @ts-expect-error The error action must belong to AppAction.
    const wrongAction: AppEffect = invalidAction;
    // @ts-expect-error The success payload must match AppAction.
    const wrongPayload: AppEffect = invalidPayload;

    return [foreign, wrongAction, wrongPayload];
  };

  test('application effect type assertions are checked by tsc', () => {
    expect(checkAppEffectTypes).toBeTypeOf('function');
  });
});

test('a countdown leaves subsequent requests and their error handlers intact', async () => {
  vi.useFakeTimers();
  try {
    const operation = define.operation<TestPaths>()({
      method: 'get',
      url: '/interface',
    });
    const retry = createRetryManager();
    const onFailure = vi.fn();
    const onApiFailure = vi.fn(() => {
      return undefined;
    });
    const fetch = vi.fn(async () => {
      return new Response(null, {
        status: 503,
        headers: { 'Retry-After': '120' },
      });
    });

    fetch.mockResolvedValueOnce(
      new Response(null, {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
    );

    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch,
      onFailure,
    });
    const dispatch = vi.fn(async () => {});
    const effect = createApiEffect(operation, {
      defaultError: {
        code: 'LIMIT',
        message: 'Wait',
        path: [],
      },
      onError: () => {
        return { action: 'root/Failed' };
      },
    });
    const { ApiEffect: run } = createApiEffector<TestPaths, Trigger>(api, {
      retry,
      onApiFailure,
    });
    const deadline = Date.now() + 60000;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const leave = retry.subscribe(operation, () => {
      throw new Error('Subscriber failed');
    });

    await run({
      effect,
      dispatch,
    });

    expect(onFailure).toHaveBeenCalledWith({
      kind: 'http',
      status: 429,
      errors: [],
      retryAt: deadline,
    });

    leave();

    expect(log).toHaveBeenCalledOnce();

    expect(onApiFailure).toHaveBeenCalledOnce();

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ action: 'root/Failed' });

    expect(retry.remaining(operation)).toBe(60);

    vi.advanceTimersByTime(1000);

    await run({
      effect,
      dispatch,
    });

    expect(fetch).toHaveBeenCalledTimes(2);

    expect(onFailure).toHaveBeenLastCalledWith({
      kind: 'http',
      status: 503,
      errors: [],
    });

    expect(onApiFailure).toHaveBeenCalledTimes(2);

    expect(dispatch).toHaveBeenCalledTimes(2);

    expect(retry.remaining(operation)).toBe(59);

    vi.advanceTimersByTime(59000);

    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    vi.restoreAllMocks();

    vi.useRealTimers();
  }
});
