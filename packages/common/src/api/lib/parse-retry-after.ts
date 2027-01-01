import { guard } from '../../shared';
import type { Nlx, Ulx } from '../../types';
import {
  ASCTIME_DATE_PATTERN,
  RFC_850_DATE_PATTERN,
} from '../constants/http-date-patterns';

// RFC 9110 §5.6.7: a two-digit year more than 50 years ahead is in the past.
const parseHttpDate = (value: string, now: number) => {
  const legacy = RFC_850_DATE_PATTERN.exec(value);

  if (legacy) {
    const [, weekday, day, month, shortYear, time] = legacy;
    const limit = new Date(now);
    const lastYear = limit.getUTCFullYear() + 50;
    const cutoff = limit.setUTCFullYear(lastYear);
    const year = lastYear - ((lastYear - Number(shortYear)) % 100);
    const canonical = `${weekday.slice(0, 3)}, ${day} ${month} ${year} ${time} GMT`;
    const date = new Date(canonical);

    return date.getTime() <= cutoff && date.toUTCString() === canonical
      ? date.getTime()
      : undefined;
  }

  if (ASCTIME_DATE_PATTERN.test(value)) {
    const date = new Date(`${value} GMT`);
    const [weekday, , month, year, time] = date.toUTCString().split(' ');
    const paddedDay = String(date.getUTCDate()).padStart(2);
    const canonical = `${weekday.slice(0, 3)} ${month} ${paddedDay} ${time} ${year}`;

    return value === canonical ? date.getTime() : undefined;
  }

  const date = new Date(value);

  return date.toUTCString() === value ? date.getTime() : undefined;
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

  const deadline = parseHttpDate(value, now);

  return !guard.ulx(deadline) && deadline > now ? deadline : undefined;
};
