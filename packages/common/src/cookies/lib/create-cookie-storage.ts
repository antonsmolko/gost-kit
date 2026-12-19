import { guard, throwError } from '../../shared';
import { YEAR_IN_SECONDS } from '../consts';
import type { CookieStorageOptions } from '../types/cookie-storage-options';
import { readCookie } from './read-cookie';
import { withCookieDocument } from './with-cookie-document';
import { writeCookie } from './write-cookie';

export const createCookieStorage = ({
  maxAge = YEAR_IN_SECONDS,
}: CookieStorageOptions = {}) => {
  if (!guard.nlx(maxAge) && !guard.positiveSafeInteger(maxAge)) {
    throwError({
      module: 'cookies',
      stage: 'configure',
      message: 'Cookie maxAge must be a positive integer in seconds or null',
    });
  }

  return {
    get: (key: string) => {
      return withCookieDocument('get', () => {
        return readCookie(key);
      });
    },
    set: (key: string, value: string) => {
      return writeCookie(key, value, maxAge);
    },
    remove: (key: string) => {
      return writeCookie(key, '', 0);
    },
  };
};
