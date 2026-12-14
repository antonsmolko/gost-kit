import type { ThrowErrorParams } from '../../types/throw-error-params';
import { formatLog } from './format-log';

export const formatError = (params: ThrowErrorParams): Error => {
  return new Error(formatLog(params), { cause: params.cause });
};
