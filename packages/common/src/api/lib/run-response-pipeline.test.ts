import { expect, test, vi } from 'vitest';
import {
  responsePipeline,
  type ApiOperationDefinition,
  type ApiFailure,
} from '..';
import { runResponsePipeline } from './run-response-pipeline';
import type { TestPaths, TestUser } from '../types/api-client.test';

test.each<ApiFailure['kind']>(['http', 'network', 'contract', 'aborted'])(
  '%s failure passes through unchanged without running mapper',
  async (kind) => {
    const mapResponse = vi.fn((dto: TestUser) => {
      return { label: dto.name };
    });
    const validate = vi.fn(() => {
      return [];
    });
    const operation = {
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.validate(validate).map(mapResponse),
    } satisfies ApiOperationDefinition<TestPaths>;
    const result = {
      type: 'error' as const,
      error: {
        kind,
        errors: [],
      },
    };

    expect(await runResponsePipeline(result, operation)).toBe(result);

    expect(validate).not.toHaveBeenCalled();

    expect(mapResponse).not.toHaveBeenCalled();
  },
);

test('successful DTO is mapped exactly once and async mapper is awaited', async () => {
  const mapResponse = vi.fn(async (dto: TestUser) => {
    await Promise.resolve();

    return { label: dto.name };
  });
  const operation = {
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline.map(mapResponse),
  } satisfies ApiOperationDefinition<TestPaths>;

  expect(
    await runResponsePipeline(
      {
        type: 'ok',
        data: {
          id: 1,
          name: 'Ada',
        },
      },
      operation,
    ),
  ).toEqual({
    type: 'ok',
    data: { label: 'Ada' },
  });

  expect(mapResponse).toHaveBeenCalledExactlyOnceWith({
    id: 1,
    name: 'Ada',
  });
});

test.each(['throw', 'reject'] as const)(
  '%s mapper failure becomes contract without inventing status',
  async (mode) => {
    const operation = {
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.map(() => {
        const error = new DOMException('Bad DTO', 'AbortError');

        if (mode === 'reject') {
          return Promise.reject(error);
        }

        throw error;
      }),
    } satisfies ApiOperationDefinition<TestPaths>;

    expect(
      await runResponsePipeline(
        {
          type: 'ok',
          data: {
            id: 1,
            name: 'Ada',
          },
        },
        operation,
      ),
    ).toEqual({
      type: 'error',
      error: {
        kind: 'contract',
        errors: [],
      },
    });
  },
);

test.each([null, undefined, false, 0, ''])(
  'preserves valid falsy mapper output: %j',
  async (output) => {
    const operation = {
      method: 'post',
      url: '/users/{id}',
      response: responsePipeline.map(() => {
        return output;
      }),
    } satisfies ApiOperationDefinition<TestPaths>;

    expect(
      await runResponsePipeline(
        {
          type: 'ok',
          data: {
            id: 1,
            name: 'Ada',
          },
        },
        operation,
      ),
    ).toEqual({
      type: 'ok',
      data: output,
    });
  },
);

test('validates before applying the async mapper to the original DTO', async () => {
  const dto = {
    id: 1,
    name: 'Ada',
  };
  const validate = vi.fn((_raw: unknown) => {
    return [];
  });
  const map = vi.fn(async (data: TestUser) => {
    return { label: data.name };
  });
  const operation = {
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline.validate(validate).map(map),
  } satisfies ApiOperationDefinition<TestPaths>;

  expect(
    await runResponsePipeline(
      {
        type: 'ok',
        data: dto,
      },
      operation,
    ),
  ).toEqual({
    type: 'ok',
    data: { label: 'Ada' },
  });

  expect(validate).toHaveBeenCalledExactlyOnceWith(dto);

  expect(map).toHaveBeenCalledExactlyOnceWith(dto);

  expect(map.mock.calls[0][0]).toBe(dto);

  expect(validate.mock.invocationCallOrder[0]).toBeLessThan(
    map.mock.invocationCallOrder[0],
  );
});

test('a thrown validator uses the contract fallback without calling the mapper', async () => {
  const map = vi.fn((dto: TestUser) => {
    return dto.name;
  });
  const operation = {
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline
      .validate(() => {
        throw new Error('Broken validator');
      })
      .map(map),
  } satisfies ApiOperationDefinition<TestPaths>;

  expect(
    await runResponsePipeline(
      {
        type: 'ok',
        data: {
          id: 1,
          name: 'Ada',
        },
      },
      operation,
    ),
  ).toEqual({
    type: 'error',
    error: {
      kind: 'contract',
      errors: [],
    },
  });

  expect(map).not.toHaveBeenCalled();
});

test('validation-only pipelines pass through the same DTO', async () => {
  const dto = {
    id: 1,
    name: 'Ada',
  };
  const validate = vi.fn((_raw: unknown) => {
    return [];
  });
  const operation = {
    method: 'post',
    url: '/users/{id}',
    response: responsePipeline.validate(validate),
  } satisfies ApiOperationDefinition<TestPaths>;
  const result = await runResponsePipeline(
    {
      type: 'ok',
      data: dto,
    },
    operation,
  );

  expect(validate).toHaveBeenCalledExactlyOnceWith(dto);

  if (result.type === 'ok') {
    expect(result.data).toBe(dto);
  } else {
    expect.unreachable('Expected the original DTO');
  }
});
