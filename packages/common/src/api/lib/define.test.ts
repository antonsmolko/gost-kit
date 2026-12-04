import { expect, expectTypeOf, test } from 'vitest';
import { define } from './define';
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
