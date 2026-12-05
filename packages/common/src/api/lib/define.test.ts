import { expect, expectTypeOf, test, vi } from 'vitest';
import { define } from './define';
import { createApiClient } from './create-api-client';
import { createApiEffect, type ApiEffect } from '../domain/fc/effect';
import { createApiEffector } from '../domain/fc/effector';
import type { ApiConfig } from '../types/api-config';
import type { ApiPaths } from '../types/api-paths';
import { responsePipeline } from './response-pipeline';
import type { ApiOperationData } from '../types/api-operation-data';
import type { ApiResponsePipeline } from '../types/api-response-pipeline';
import type { TestPaths, TestUser } from '../types/api-client.test';

test('define.operation preserves the descriptor and infers mapper output', () => {
  const descriptor = {
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline.map((dto: { id: number; name: string }) => {
      return dto.name;
    }),
  } as const;
  const operation = define.operation<TestPaths>()(descriptor);

  expect(operation).toBe(descriptor);

  expectTypeOf<ApiOperationData<typeof operation>>().toEqualTypeOf<string>();

  expectTypeOf(operation.url).toEqualTypeOf<'/users/{id}'>();
});

test('define.operation retains DTO and mapper output when a pipeline type makes mapping optional', () => {
  const build = (response: ApiResponsePipeline<TestUser, string>) => {
    return define.operation<TestPaths>()({
      method: 'post',
      url: '/users/{id}',
      response,
    });
  };
  const pipeline = responsePipeline.validate(() => {
    return [];
  });
  const operation = build(pipeline);

  expect(operation.response).toBe(pipeline);

  expectTypeOf<ApiOperationData<typeof operation>>().toEqualTypeOf<
    TestUser | string
  >();
});

type HeaderPaths = {
  '/status': { get: { responses: { 204: { content?: never } } } };
  '/logout': {
    post: {
      parameters: { header: { Origin: string; 'X-CSRF': '1' } };
      requestBody: { content: { 'application/json': Record<string, never> } };
      responses: { 204: { content?: never } };
    };
  };
  '/reports/{id}': {
    post: {
      parameters: {
        path: { id: string };
        header: { Origin: string; 'X-CSRF': '1'; 'Idempotency-Key': string };
      };
      requestBody: { content: { 'application/json': { published: boolean } } };
      responses: { 200: { content: { 'application/json': boolean } } };
    };
  };
};

const config = define.config<HeaderPaths>()({
  headers: { 'x-csrf': '1' },
  environmentHeaders: { post: ['Origin'] },
});

type AppPaths = ApiPaths<typeof config>;

const checkHeaderTypes = () => {
  const api = createApiClient(config, { baseUrl: 'https://example.test' });

  void api.request('post', '/logout', { body: {} });

  // @ts-expect-error body remains required
  void api.request('post', '/logout', {});

  // @ts-expect-error route remains checked
  void api.request('post', '/missing', { body: {} });

  void api.request('post', '/reports/{id}', {
    // @ts-expect-error an unrelated header remains required
    params: { path: { id: '1' } },
    body: { published: true },
  });

  const logout = define.operation<AppPaths>()({
    method: 'post',
    url: '/logout',
  });

  createApiEffect(logout, {
    body: {},
    defaultError: {
      code: 'FAILED',
      message: 'Failed',
      path: [],
    },
  });

  const report = define.operation<AppPaths>()({
    method: 'post',
    url: '/reports/{id}',
  });

  createApiEffect(report, {
    // @ts-expect-error effects also require the unrelated header
    params: { path: { id: '1' } },
    body: { published: true },
    defaultError: {
      code: 'FAILED',
      message: 'Failed',
      path: [],
    },
  });

  void api.request('post', '/reports/{id}', {
    params: {
      path: { id: '1' },
      header: { 'Idempotency-Key': '42' },
    },
    body: { published: true },
  });

  const plain = createApiClient<HeaderPaths>({
    baseUrl: 'https://example.test',
  });

  // @ts-expect-error plain clients retain the original requirements
  void plain.request('post', '/logout', { body: {} });

  const wrongValue = define.config<HeaderPaths>()({
    headers: { 'X-CSRF': '2' },
    environmentHeaders: { post: ['Origin'] },
  });

  void createApiClient(wrongValue, { baseUrl: 'https://example.test' }).request(
    'post',
    '/logout',
    // @ts-expect-error wrong literal header value does not satisfy the contract
    { body: {} },
  );
};

test('configured request and effect inputs retain the remaining schema requirements', () => {
  expect(checkHeaderTypes).toBeTypeOf('function');
});

test('configured headers reach the transport without setting environment headers or leaking between clients', async () => {
  const requests: Request[] = [];
  const fetch = async (request: Request) => {
    requests.push(request);

    return new Response(null, { status: 204 });
  };
  const api = createApiClient(config, {
    baseUrl: 'https://example.test',
    fetch,
  });

  await api.request('post', '/logout', { body: {} });

  const plain = createApiClient<HeaderPaths>({
    baseUrl: 'https://example.test',
    fetch,
  });

  await plain.request('get', '/status');

  expect(requests[0].headers.get('X-CSRF')).toBe('1');

  expect(requests[0].headers.has('Origin')).toBe(false);

  expect(await requests[0].json()).toEqual({});

  expect(requests[1].headers.has('X-CSRF')).toBe(false);

  expect(requests[1].headers.has('Origin')).toBe(false);
});

test('configured operation composes with the application effector', async () => {
  const api = createApiClient(config, {
    baseUrl: 'https://example.test',
    fetch: async () => {
      return new Response(null, { status: 204 });
    },
  });
  const logout = define.operation<AppPaths>()({
    method: 'post',
    url: '/logout',
  });

  type Action = { type: 'SignedOut' };

  const effect: ApiEffect<AppPaths, Action> = createApiEffect(logout, {
    body: {},
    defaultError: {
      code: 'FAILED',
      message: 'Failed',
      path: [],
    },
    onSuccess: (data) => {
      expectTypeOf(data).toEqualTypeOf<undefined>();

      return { action: 'root/SignedOut' };
    },
  });
  const actions: unknown[] = [];
  const effector = createApiEffector<AppPaths, Action>(api);

  await effector.ApiEffect({
    effect,
    dispatch: async (...[action]) => {
      actions.push(action);
    },
  });

  expect(actions).toEqual([{ action: 'root/SignedOut' }]);
});

test('index-signature headers keep their required header container', () => {
  type Paths = {
    '/loose': {
      post: {
        parameters: { header: Record<string, string> };
        responses: { 204: { content?: never } };
      };
    };
  };

  const config = define.config<Paths>()({ headers: { 'x-a': '1' } });

  type Params = ApiPaths<typeof config>['/loose']['post']['parameters'];

  expect(config.headers).toEqual({ 'x-a': '1' });

  expectTypeOf<Params>().toExtend<{ header: Record<string, string> }>();
});

const checkUnconfiguredClient = () => {
  const config: ApiConfig = { headers: { 'x-a': '1' } };

  // @ts-expect-error a generic ApiConfig has no operation schema
  createApiClient(config, { baseUrl: '/api' });

  // @ts-expect-error a configuration must carry a schema from define.config
  createApiClient({ headers: { 'x-a': '1' } }, { baseUrl: '/api' });
};

test('unconfigured client types are checked by tsc', () => {
  expect(checkUnconfiguredClient).toBeTypeOf('function');
});

test('configured clients preserve error mapping and failure reporting', async () => {
  const errors = [
    {
      code: 'DENIED',
      message: 'Denied',
      path: [],
    },
  ];
  const mapErrors = vi.fn((_body: unknown, _response: Response) => {
    return errors;
  });
  const onFailure = vi.fn();
  const api = createApiClient(config, {
    baseUrl: 'https://example.test',
    mapErrors,
    onFailure,
    fetch: async () => {
      return Response.json({ reason: 'denied' }, { status: 403 });
    },
  });
  const result = await api.request('post', '/logout', { body: {} });

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'http',
      status: 403,
      errors,
    },
  });

  expect(mapErrors).toHaveBeenCalledOnce();

  expect(mapErrors.mock.calls[0]?.[0]).toEqual({ reason: 'denied' });

  expect(onFailure).toHaveBeenCalledExactlyOnceWith({
    kind: 'http',
    status: 403,
    errors,
  });
});
