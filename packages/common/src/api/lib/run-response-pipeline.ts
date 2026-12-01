import type { ApiOperation } from '../types/api-operation';
import type { ApiResult } from '../types/api-result';
import { guard } from '../../sharred';
import type { AnyFn } from '../../types';

/** Run response validation and mapping before effect callbacks. */
export const runResponsePipeline = async (
  result: ApiResult<unknown>,
  operation: ApiOperation,
): Promise<ApiResult<unknown>> => {
  if (result.type === 'error') {
    return result;
  }

  // Operation types correlate DTO and mapper at construction. The dynamic handler
  // erases that endpoint once, after the schema-typed request has completed.
  const mapResponse = operation.mapResponse as AnyFn<[unknown]>;

  try {
    if (operation.validateResponse) {
      const errors = await Promise.resolve(
        operation.validateResponse(result.data),
      );

      if (!guard.array(errors)) {
        throw new TypeError('Response validator must return AppError[]');
      }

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

    return {
      type: 'ok',
      data: await mapResponse(result.data),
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
