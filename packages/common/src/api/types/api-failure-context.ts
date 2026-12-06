import type { ApiFailure } from './api-failure';
import type { ApiOperation } from './api-operation';

/** Treat operation and failure (including errors) as read-only. The failure instance is shared with onError. */
export type ApiFailureContext = {
  readonly operation: ApiOperation;
  readonly failure: ApiFailure;
};
