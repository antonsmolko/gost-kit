import { guard, throwError } from '../../shared';
import type { Nlx } from '../../types';
import { readCookie } from './read-cookie';

export const writeCookie = (
  key: string,
  value: string,
  seconds: Nlx<number>,
) => {
  const lifetime = guard.nlx(seconds) ? '' : `; Max-Age=${seconds}`;
  const expectedValue = seconds === 0 ? null : value;

  document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Path=/${lifetime}; SameSite=Lax`;

  if (readCookie(key) !== expectedValue) {
    throwError({
      module: 'cookies',
      stage: 'write',
      message: 'Cookie write was not applied',
    });
  }
};
