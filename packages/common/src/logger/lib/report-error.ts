import { formatError } from '../../shared/lib/format-error';
import { formatLog } from '../../shared/lib/format-log';
import { guard } from '../../shared/lib/guard';
import type { ReportErrorParams } from '../types/report-error-params';
import { logger } from './logger';
import { causeCategory } from './cause-category';
import { isThrownErrorChain } from './is-thrown-error-chain';

export const reportError = ({
  metadata,
  preserveCause,
  ...params
}: ReportErrorParams): void => {
  const { cause } = params;

  const preserve = guard.ulx(preserveCause)
    ? isThrownErrorChain(cause)
    : guard.true(preserveCause) && guard.error(cause);

  if (preserve) {
    logger.error(formatError(params), metadata);

    return;
  }

  const details = guard.ulx(cause)
    ? metadata
    : {
        ...metadata,
        cause: causeCategory(cause),
      };

  logger.error(formatLog(params), details);
};
