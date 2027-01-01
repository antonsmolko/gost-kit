import { guard } from '../../shared';
import type { Nlx, Ulx } from '../../types';
import {
  ASCTIME_DATE_PATTERN,
  RFC_850_DATE_PATTERN,
} from '../constants/http-date-patterns';

export const parseRetryAfter = (
  header: Nlx<string>,
  now = Date.now(),
): Ulx<number> => {
  const value = header?.trim();

  if (!value) {
    return undefined;
  }

  if (guard.stringDigits(value)) {
    const deadline = now + Number(value) * 1000;

    return guard.positiveSafeInteger(deadline) && deadline > now
      ? deadline
      : undefined;
  }

  const isAsctime = ASCTIME_DATE_PATTERN.test(value);
  const date = new Date(isAsctime ? `${value} GMT` : value);

  // Reject loose Date.parse inputs such as "-1", "1.5" or a bare year.
  if (
    date.toUTCString() !== value &&
    !isAsctime &&
    !RFC_850_DATE_PATTERN.test(value)
  ) {
    return undefined;
  }

  return date.getTime() > now ? date.getTime() : undefined;
};
