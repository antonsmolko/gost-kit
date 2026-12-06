import { formatLog } from './format-log';
import type { ThrowErrorParams } from '../../types/throw-error-params';

export const throwError = ({ cause, ...params }: ThrowErrorParams): never => {
  throw new Error(formatLog(params), { cause });
};
