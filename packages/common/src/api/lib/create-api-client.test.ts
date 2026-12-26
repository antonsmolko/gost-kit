import { expect, test, vi } from 'vitest';
import { createApiClient } from './create-api-client';
import { define } from './define';
import type { ApiClientOptions } from '../types/api-client-options';
import type { TestPaths } from '../types/api-client.test';

const user = {
  id: 1,
  name: 'Ada',
};
const get = [
  'get',
  '/users/{id}',
  {
    params: {
      path: { id: 1 },
      query: { active: true },
    },
  },
] as const;
const setup = (response: Response) => {
  const fetch = vi.fn(async (_request: Request) => {
    return response;
  });

  return {
    fetch,
    api: createApiClient<TestPaths>({
      baseUrl: 'https://example.test/api',
      fetch,
    }),
  };
};

test('GET serializes typed path/query and returns centrally parsed data', async () => {
  const { api, fetch } = setup(Response.json(user));

  expect(await api.request(...get)).toEqual({
    type: 'ok',
    data: user,
  });

  const request = fetch.mock.calls[0][0];

  expect(request.url).toBe('https://example.test/api/users/1?active=true');

  expect(request.method).toBe('GET');
});

test('POST sends body and explicitly configured headers', async () => {
  const { api, fetch } = setup(Response.json(user, { status: 201 }));

  await api.request('post', '/users/{id}', {
    params: { path: { id: 1 } },
    body: { name: 'Ada' },
    headers: { 'X-Test': 'yes' },
  });

  const request = fetch.mock.calls[0][0];

  expect(request.method).toBe('POST');

  expect(await request.json()).toEqual({ name: 'Ada' });

  expect(request.headers.get('X-Test')).toBe('yes');
});

test('204 and HEAD succeed with undefined and JSON null remains null', async () => {
  expect(
    await setup(new Response(null, { status: 204 })).api.request(
      'delete',
      '/empty',
    ),
  ).toEqual({
    type: 'ok',
    data: undefined,
  });

  expect(
    await setup(new Response(null)).api.request('head', '/health'),
  ).toEqual({
    type: 'ok',
    data: undefined,
  });

  expect(await setup(Response.json(null)).api.request(...get)).toEqual({
    type: 'ok',
    data: null,
  });
});

test.each([
  ['JSON', Response.json({ message: 'Forbidden' }, { status: 403 })],
  ['text', new Response('Bad gateway', { status: 502 })],
  ['empty', new Response(null, { status: 401 })],
])(
  'HTTP %s errors preserve HTTP classification before success validation',
  async (_name, response) => {
    expect(await setup(response).api.request(...get)).toEqual({
      type: 'error',
      error: {
        kind: 'http',
        status: response.status,
        errors: [],
      },
    });
  },
);

test('custom error mapping runs once centrally with parsed error and response', async () => {
  const errors = [
    {
      code: 'NAME',
      message: 'Invalid name',
      path: ['name'],
    },
  ];
  const response = Response.json({ fields: ['name'] }, { status: 422 });
  const mapErrors = vi.fn(() => {
    return errors;
  });
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      return response;
    },
    mapErrors,
  });

  expect(await api.request(...get)).toEqual({
    type: 'error',
    error: {
      kind: 'http',
      status: 422,
      errors,
    },
  });

  expect(mapErrors).toHaveBeenCalledExactlyOnceWith(
    { fields: ['name'] },
    response,
  );
});

test('onFailure sees mapped HTTP errors and the request returns the same failure', async () => {
  const errors = [
    {
      code: 'invalid_session',
      message: 'Session expired',
      path: [],
    },
  ];
  const onFailure = vi.fn();
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      return Response.json({ code: 'invalid_session' }, { status: 401 });
    },
    mapErrors: () => {
      return errors;
    },
    onFailure,
  });

  const result = await api.request(...get);

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'http',
      status: 401,
      errors,
    },
  });

  expect(onFailure).toHaveBeenCalledExactlyOnceWith({
    kind: 'http',
    status: 401,
    errors,
  });
});

test('onFailure is isolated per client and runs only for failed requests', async () => {
  const observeFirst = vi.fn();
  const observeSecond = vi.fn();
  const first = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      throw new TypeError('Failed to fetch');
    },
    onFailure: observeFirst,
  });
  const second = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      return Response.json(user);
    },
    onFailure: observeSecond,
  });

  expect(await first.request(...get)).toEqual({
    type: 'error',
    error: {
      kind: 'network',
      errors: [],
    },
  });

  expect(await second.request(...get)).toEqual({
    type: 'ok',
    data: user,
  });

  expect(observeFirst).toHaveBeenCalledExactlyOnceWith({
    kind: 'network',
    errors: [],
  });

  expect(observeSecond).not.toHaveBeenCalled();
});

test('onFailure observes each failed request once, including contract failures and cancellations', async () => {
  const onFailure = vi.fn();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response('{}', { headers: { 'Content-Type': 'text/plain' } }),
    )
    .mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch,
    onFailure,
  });
  const contract = {
    kind: 'contract',
    status: 200,
    errors: [],
  };
  const aborted = {
    kind: 'aborted',
    errors: [],
  };

  expect(await api.request(...get)).toEqual({
    type: 'error',
    error: contract,
  });

  expect(onFailure).toHaveBeenCalledExactlyOnceWith(contract);

  expect(await api.request(...get)).toEqual({
    type: 'error',
    error: aborted,
  });

  expect(onFailure.mock.calls).toEqual([[contract], [aborted]]);
});

test('an exception in onFailure is reported and preserves the request failure', async () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const error = new Error('Handler bug');
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      return new Response('{}', { headers: { 'Content-Type': 'text/plain' } });
    },
    onFailure: () => {
      throw error;
    },
  });

  try {
    const failure = {
      kind: 'contract',
      status: 200,
      errors: [],
    };

    expect(await api.request(...get)).toEqual({
      type: 'error',
      error: failure,
    });

    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      'Error handler failed',
      {
        failure,
        error,
      },
    );
  } finally {
    consoleError.mockRestore();
  }
});

test('error mapper exceptions propagate without becoming network failures', async () => {
  const error = new Error('Mapper bug');
  const onFailure = vi.fn();
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      return new Response(null, { status: 500 });
    },
    mapErrors: () => {
      throw error;
    },
    onFailure,
  });

  await expect(api.request(...get)).rejects.toBe(error);

  expect(onFailure).not.toHaveBeenCalled();
});

test.each([
  ['network', new TypeError('Failed to fetch')],
  ['network', null],
  ['aborted', new DOMException('Aborted', 'AbortError')],
  ['aborted', new DOMException('Timeout', 'TimeoutError')],
  ['contract', new SyntaxError('Invalid JSON')],
])(
  'transport rejection is normalized as %s without retaining raw data',
  async (kind, reason) => {
    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        throw reason;
      },
    });

    expect(await api.request(...get)).toEqual({
      type: 'error',
      error: {
        kind,
        errors: [],
      },
    });
  },
);

test.each([
  new Response('{broken', { headers: { 'Content-Type': 'application/json' } }),
  new Response('{}', { headers: { 'Content-Type': 'text/plain' } }),
  new Response(null, { headers: { 'Content-Type': 'application/json' } }),
])('invalid/missing JSON response is a contract failure', async (response) => {
  const result = await setup(response).api.request(...get);

  expect(result.type).toBe('error');

  if (result.type === 'error') {
    expect(result.error.kind).toBe('contract');
  }
});

test('JSON media suffix is supported and the response is read only once', async () => {
  const response = new Response(JSON.stringify(user), {
    headers: { 'Content-Type': 'application/vnd.example+json; charset=utf-8' },
  });

  expect(await setup(response).api.request(...get)).toEqual({
    type: 'ok',
    data: user,
  });

  expect(response.bodyUsed).toBe(true);
});

test('signal explains rejection but cannot override a resolved success', async () => {
  const controller = new AbortController();

  controller.abort();

  const options = {
    ...get[2],
    signal: controller.signal,
  };
  const rejected = createApiClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      throw new Error('Stopped');
    },
  });

  expect(await rejected.request(get[0], get[1], options)).toEqual({
    type: 'error',
    error: {
      kind: 'aborted',
      errors: [],
    },
  });

  expect(
    await setup(Response.json(user)).api.request(get[0], get[1], options),
  ).toEqual({
    type: 'ok',
    data: user,
  });
});

test('clients keep independent configuration and no browser origin is needed', async () => {
  const a = setup(Response.json(user));
  const b = setup(Response.json(null));

  expect(await a.api.request(...get)).toEqual({
    type: 'ok',
    data: user,
  });

  expect(await b.api.request(...get)).toEqual({
    type: 'ok',
    data: null,
  });
});

test('onRequest sees serialized inputs and updates only its client before transport', async () => {
  const events: string[] = [];
  const requests: Request[] = [];
  let trace = 0;
  const transport = async (request: Request) => {
    events.push('fetch');

    requests.push(request);

    return Response.json(user);
  };
  const controller = new AbortController();
  const api = createApiClient<TestPaths>({
    baseUrl: 'https://example.test/api',
    headers: { 'X-Application': 'admin' },
    onRequest: ({ request }) => {
      events.push('hook');

      expect(request.url).toBe('https://example.test/api/users/1');

      expect(request.headers.get('X-Application')).toBe('admin');

      expect(request.headers.get('X-Local')).toBe('yes');

      if (request.method === 'POST') {
        trace += 1;

        request.headers.set('X-Trace-Id', String(trace));
      }
    },
    fetch: transport,
  });
  const options = {
    params: { path: { id: 1 } },
    headers: { 'X-Local': 'yes' },
  };

  await api.request('post', '/users/{id}', {
    ...options,
    body: { name: 'June' },
    signal: controller.signal,
  });

  await api.request('post', '/users/{id}', {
    ...options,
    body: { name: 'July' },
    fetch: transport,
  });

  await api.request('get', '/users/{id}', options);

  const plain = createApiClient<TestPaths>({
    baseUrl: 'https://example.test/api',
    fetch: transport,
  });

  await plain.request('get', '/users/{id}', { params: { path: { id: 1 } } });

  expect(events).toEqual([
    'hook',
    'fetch',
    'hook',
    'fetch',
    'hook',
    'fetch',
    'fetch',
  ]);

  expect(
    requests.map((request) => {
      return request.headers.get('X-Trace-Id');
    }),
  ).toEqual(['1', '2', null, null]);

  expect(await requests[0].json()).toEqual({ name: 'June' });

  controller.abort();

  expect(requests[0].signal.aborted).toBe(true);
});

test.each([false, true])(
  'onRequest throw with aborted=%s skips transport and reports the normalized failure',
  async (aborted) => {
    const controller = new AbortController();

    if (aborted) {
      controller.abort();
    }

    const fetch = vi.fn(async () => {
      return Response.json(user);
    });
    const onFailure = vi.fn();
    const onRequest = vi.fn((): never => {
      throw new Error('Hook failed');
    });
    const api = createApiClient<TestPaths>({
      baseUrl: 'https://example.test',
      fetch,
      onFailure,
      onRequest,
    });
    const [method, url, options] = get;
    const result = await api.request(method, url, {
      ...options,
      signal: controller.signal,
    });
    const failure = {
      kind: aborted ? 'aborted' : 'network',
      errors: [],
    };

    expect(onRequest).toHaveBeenCalledOnce();

    expect(fetch).not.toHaveBeenCalled();

    expect(result).toEqual({
      type: 'error',
      error: failure,
    });

    expect(onFailure).toHaveBeenCalledExactlyOnceWith(failure);
  },
);

test('configured clients run the hook and still report HTTP failures', async () => {
  const config = define.config<TestPaths>()({
    headers: { 'X-Application': 'admin' },
  });
  const onRequest = vi.fn((_params: { request: Request }): undefined => {});
  const onFailure = vi.fn();
  const api = createApiClient(config, {
    baseUrl: 'https://example.test',
    onRequest,
    onFailure,
    fetch: async (request) => {
      expect(request).toBe(onRequest.mock.calls[0][0].request);

      expect(request.headers.get('X-Application')).toBe('admin');

      return new Response(null, { status: 503 });
    },
  });
  const result = await api.request(...get);

  expect(onRequest).toHaveBeenCalledOnce();

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'http',
      status: 503,
      errors: [],
    },
  });

  expect(onFailure).toHaveBeenCalledExactlyOnceWith({
    kind: 'http',
    status: 503,
    errors: [],
  });
});

const checkRequestHookTypes = () => {
  const asyncHook: ApiClientOptions = {
    baseUrl: '/api',
    // @ts-expect-error hooks are synchronous
    onRequest: async () => {},
  };
  const replacement: ApiClientOptions = {
    baseUrl: '/api',
    // @ts-expect-error hooks mutate the prepared request rather than returning a replacement
    onRequest: ({ request }) => {
      return request;
    },
  };

  return [asyncHook, replacement];
};

test('hook return constraints are checked by tsc', () => {
  expect(checkRequestHookTypes).toBeTypeOf('function');
});

test.each([undefined, '0'])(
  'accepts empty 202 with Content-Length %s',
  async (length) => {
    const api = createApiClient<{
      '/jobs': { post: { responses: { 202: { content?: never } } } };
    }>({
      baseUrl: 'https://example.test',
      fetch: async () => {
        return new Response(null, {
          status: 202,
          headers: length ? { 'Content-Length': length } : {},
        });
      },
    });

    expect(await api.request('post', '/jobs')).toEqual({
      type: 'ok',
      data: undefined,
    });
  },
);

test.each([user, null])('preserves JSON %j in a 202 response', async (data) => {
  const { api } = setup(Response.json(data, { status: 202 }));

  expect(await api.request(...get)).toEqual({
    type: 'ok',
    data,
  });
});

test('rejects a non-JSON media type for a non-empty 202', async () => {
  const text = new Response('null', { status: 202 });

  expect(await setup(text).api.request(...get)).toMatchObject({
    type: 'error',
    error: { kind: 'contract' },
  });
});

test('still rejects empty 200 responses', async () => {
  expect(await setup(new Response(null)).api.request(...get)).toMatchObject({
    type: 'error',
    error: { kind: 'contract' },
  });
});
