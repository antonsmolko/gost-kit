import type { ApiMethod } from './api-method';
import type { apiOperationSchema } from './api-operation-schema';
import type { ApiResponsePipeline } from './api-response-pipeline';

/** Common structural constraint; use typeof your operation to retain its schema. */
export type ApiOperation = {
  readonly method: ApiMethod;
  readonly url: string;
  readonly response?: ApiResponsePipeline<never, unknown>;
  readonly [apiOperationSchema]?: object;
};
