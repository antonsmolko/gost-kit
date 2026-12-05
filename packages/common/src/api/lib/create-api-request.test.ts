import createClient from 'openapi-fetch';
import { expect, test, vi } from 'vitest';
import { createApiRequest } from './create-api-request';
import type { TestPaths } from '../types/api-client.test';

test('notifies the observer after mapping an HTTP failure', async () => {
  const events: string[] = [];
  const errors = [
    {
      code: 'UNAVAILABLE',
      message: 'Try again later',
      path: [],
    },
  ];
  const response = Response.json({ retry: true }, { status: 503 });
  const client = createClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch: async () => {
      events.push('fetch');

      return response;
    },
  });
  const mapErrors = vi.fn(() => {
    events.push('mapErrors');

    return errors;
  });
  const onFailure = vi.fn(() => {
    events.push('onFailure');
  });
  const request = createApiRequest(client, {
    mapErrors,
    onFailure,
  });

  const result = await request('delete', '/empty');

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'http',
      status: 503,
      errors,
    },
  });

  expect(mapErrors).toHaveBeenCalledExactlyOnceWith({ retry: true }, response);

  expect(onFailure).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      kind: 'http',
      errors,
    }),
  );

  expect(events).toEqual(['fetch', 'mapErrors', 'onFailure']);
});

test('classifies a rejected request using the forwarded abort signal', async () => {
  const controller = new AbortController();
  const fetch = vi.fn(async (_request: Request) => {
    controller.abort();
    throw new Error('Transport stopped');
  });
  const client = createClient<TestPaths>({
    baseUrl: 'https://example.test',
    fetch,
  });
  const onFailure = vi.fn();
  const request = createApiRequest(client, { onFailure });

  const result = await request('delete', '/empty', {
    signal: controller.signal,
  });

  expect(fetch.mock.calls[0][0].signal.aborted).toBe(true);

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'aborted',
      errors: [],
    },
  });

  expect(onFailure).toHaveBeenCalledExactlyOnceWith({
    kind: 'aborted',
    errors: [],
  });
});
