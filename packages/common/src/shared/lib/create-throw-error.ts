import type { ThrowErrorParams } from '../../types/throw-error-params';
import { formatError } from './format-error';
import { thrownErrors } from './thrown-errors';

export const createThrowError = (ErrorType: ErrorConstructor) => {
  return (params: ThrowErrorParams): never => {
    const error = formatError(params, ErrorType);

    try {
      const stack = error.stack;

      thrownErrors.set(error, {
        prototype: ErrorType.prototype,
        message: error.message,
        cause: error.cause,
        stack,
        stackGetter: Object.getOwnPropertyDescriptor(error, 'stack')?.get,
      });
    } catch {
      // A custom stack formatter must never replace the intended exception.
    }

    throw error;
  };
};
