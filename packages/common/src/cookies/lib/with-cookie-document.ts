import { throwError } from '../../shared';
import type { AnyFn } from '../../types';

export const withCookieDocument = <TResult>(
  stage: 'get' | 'set' | 'remove',
  run: AnyFn<[], TResult>,
): TResult => {
  try {
    if (globalThis.document && 'cookie' in document) {
      return run();
    }
  } catch (cause) {
    return throwError({
      module: 'cookies',
      stage,
      message: 'Cookie operation failed',
      cause,
    });
  }

  return throwError({
    module: 'cookies',
    stage,
    message: 'document.cookie is unavailable',
  });
};
