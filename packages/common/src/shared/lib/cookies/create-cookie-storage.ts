import { guard } from '../guard';
import { throwError } from '../throw-error';
import type { CookieStorageOptions } from '../../types/cookie-storage-options';
import { readCookie } from './read-cookie';
import { writeCookie } from './write-cookie';

const yearInSeconds = 365 * 24 * 60 * 60;

export const createCookieStorage = ({
  maxAge = yearInSeconds,
}: CookieStorageOptions = {}) => {
  if (!guard.nlx(maxAge) && !guard.positiveSafeInteger(maxAge)) {
    throwError({
      module: 'cookies',
      stage: 'configure',
      message: 'Cookie maxAge must be a positive integer in seconds or null',
    });
  }

  return {
    get: readCookie,
    set: (key: string, value: string) => {
      return writeCookie(key, value, maxAge);
    },
    remove: (key: string) => {
      return writeCookie(key, '', 0);
    },
  };
};
