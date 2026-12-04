import type { ApiOperation } from '../types/api-operation';
import type { ApiResult } from '../types/api-result';
import type { AnyFn } from '../../types';

/** Run response validation and mapping before effect callbacks. */
export const runResponsePipeline = async (
  result: ApiResult<unknown>,
  operation: ApiOperation,
): Promise<ApiResult<unknown>> => {
  if (result.type === 'error' || !operation.response) {
    return result;
  }

  const { validate, mapResponse } = operation.response;

  try {
    if (validate) {
      const errors = validate(result.data);

      if (errors.length > 0) {
        return {
          type: 'error',
          error: {
            kind: 'contract',
            errors,
          },
        };
      }
    }

    if (!mapResponse) {
      return result;
    }

    // The operation definition ties the mapper to the endpoint DTO. The
    // dynamic executor receives that DTO with the endpoint type erased.
    const map = mapResponse as AnyFn<[unknown]>;

    return {
      type: 'ok',
      data: await map(result.data),
    };
  } catch {
    return {
      type: 'error',
      error: {
        kind: 'contract',
        errors: [],
      },
    };
  }
};
