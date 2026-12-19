import type { ThrowErrorParams } from '../../types/throw-error-params';
import { formatLog } from './format-log';

export const formatError = (
  params: ThrowErrorParams,
  ErrorType: ErrorConstructor = Error,
): Error => {
  return new ErrorType(formatLog(params), { cause: params.cause });
};
