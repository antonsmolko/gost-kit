import { guard, throwError } from '../../shared';
import type { CookieStorageOptions } from '../types/cookie-storage-options';
import type { PersistStorage } from '../types/persist-storage';
import { readCookie } from './read-cookie';
import { writeCookie } from './write-cookie';

const yearInSeconds = 365 * 24 * 60 * 60;

export const createCookieStorage = ({
  maxAge = yearInSeconds,
}: CookieStorageOptions = {}): PersistStorage => {
  if (!guard.nlx(maxAge) && !guard.positiveSafeInteger(maxAge)) {
    throwError({
      module: 'persistence',
      stage: 'cookie',
      message: 'Cookie maxAge must be a positive integer in seconds or null',
    });
  }

  return {
    get: readCookie,
    set: (key, value) => {
      return writeCookie(key, value, maxAge);
    },
    remove: (key) => {
      return writeCookie(key, '', 0);
    },
  };
};
