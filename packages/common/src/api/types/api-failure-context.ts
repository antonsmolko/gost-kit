import type { ApiFailure } from './api-failure';
import type { ApiOperation } from './api-operation';

export type ApiFailureContext = {
  readonly operation: ApiOperation;
  readonly failure: ApiFailure;
};
