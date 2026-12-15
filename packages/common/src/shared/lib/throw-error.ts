import type { ThrowErrorParams } from '../../types/throw-error-params';
import { formatError } from './format-error';
import { thrownErrors } from './thrown-errors';

export const throwError = (params: ThrowErrorParams): never => {
  const error = formatError(params);

  try {
    const stack = error.stack;

    thrownErrors.set(error, {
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
