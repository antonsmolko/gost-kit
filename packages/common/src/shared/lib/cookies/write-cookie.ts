import { guard } from '../guard';
import { throwError } from '../throw-error';
import type { Nlx } from '../../../types';
import { readCookie } from './read-cookie';

export const writeCookie = (
  key: string,
  value: string,
  seconds: Nlx<number>,
) => {
  const lifetime = guard.nlx(seconds) ? '' : `; Max-Age=${seconds}`;

  document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Path=/${lifetime}; SameSite=Lax`;

  if (readCookie(key) !== (seconds === 0 ? null : value)) {
    throwError({
      module: 'cookies',
      stage: 'write',
      message: 'Cookie write was not applied',
    });
  }
};
