import type { ThrowErrorParams } from '../../types/throw-error-params';
import { formatError } from './format-error';

export const throwError = (params: ThrowErrorParams): never => {
  throw formatError(params);
};
