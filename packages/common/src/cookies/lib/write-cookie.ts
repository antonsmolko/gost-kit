import { guard, throwError } from '../../shared';
import type { Nlx } from '../../types';
import { readCookie } from './read-cookie';
import { withCookieDocument } from './with-cookie-document';

export const writeCookie = (
  key: string,
  value: string,
  seconds: Nlx<number>,
) => {
  const lifetime = guard.nlx(seconds) ? '' : `; Max-Age=${seconds}`;
  const expectedValue = seconds === 0 ? null : value;

  const stage = seconds === 0 ? 'remove' : 'set';
  const actualValue = withCookieDocument(stage, () => {
    document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Path=/${lifetime}; SameSite=Lax`;

    return readCookie(key);
  });

  if (actualValue !== expectedValue) {
    throwError({
      module: 'cookies',
      stage,
      message: 'Cookie write was not applied',
    });
  }
};
