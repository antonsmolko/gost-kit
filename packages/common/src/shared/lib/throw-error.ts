import type { ThrowErrorParams } from '../../types/throw-error-params';
import { formatError } from './format-error';
import { thrownErrors } from './thrown-errors';

export const throwError = (params: ThrowErrorParams): never => {
  const error = formatError(params);

  thrownErrors.set(error, {
    message: error.message,
    cause: error.cause,
  });

  throw error;
};
