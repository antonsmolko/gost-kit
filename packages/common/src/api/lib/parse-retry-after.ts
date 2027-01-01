import { guard } from '../../shared';
import type { Nlx, Ulx } from '../../types';
import {
  ASCTIME_DATE_PATTERN,
  RFC_850_DATE_PATTERN,
} from '../constants/http-date-patterns';

// Round-trip each wire format so Date cannot silently roll invalid days or hours forward.
const matchesHttpDate = (value: string, date: Date) => {
  const utc = date.toUTCString();

  if (utc === value) {
    return true;
  }

  const [weekday, day, month, year, time] = utc.split(' ');
  const shortDay = weekday.slice(0, 3);

  if (ASCTIME_DATE_PATTERN.test(value)) {
    const paddedDay = String(date.getUTCDate()).padStart(2);

    return value === `${shortDay} ${month} ${paddedDay} ${time} ${year}`;
  }

  if (RFC_850_DATE_PATTERN.test(value)) {
    return (
      value.startsWith(shortDay) &&
      value.endsWith(`, ${day}-${month}-${year.slice(-2)} ${time} GMT`)
    );
  }

  return false;
};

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
  const deadline = date.getTime();

  return deadline > now && matchesHttpDate(value, date) ? deadline : undefined;
};
