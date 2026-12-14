import { formatLog } from '../../shared/lib/format-log';
import { guard } from '../../shared/lib/guard';
import type { ReportErrorParams } from '../types/report-error-params';
import { logger } from './logger';

// Error names, messages and stacks can contain user-controlled data.
const causeCategory = (cause: unknown): string => {
  if (cause instanceof TypeError) {
    return 'TypeError';
  }

  if (cause instanceof URIError) {
    return 'URIError';
  }

  return guard.error(cause) ? 'Error' : 'unknown';
};

export const reportError = ({
  cause,
  metadata,
  ...params
}: ReportErrorParams): void => {
  const details = guard.ulx(cause)
    ? metadata
    : {
        ...metadata,
        cause: causeCategory(cause),
      };

  logger.error(formatLog(params), details);
};
