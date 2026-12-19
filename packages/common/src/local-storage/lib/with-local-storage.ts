import { throwError } from '../../shared';
import type { AnyFn } from '../../types';

export const withLocalStorage = <TResult>(
  stage: 'get' | 'set' | 'remove',
  run: AnyFn<[storage: Storage], TResult>,
): TResult => {
  try {
    const storage = globalThis.window?.localStorage;

    if (storage) {
      return run(storage);
    }
  } catch (cause) {
    return throwError({
      module: 'local-storage',
      stage,
      message: 'Storage operation failed',
      cause,
    });
  }

  return throwError({
    module: 'local-storage',
    stage,
    message: 'Browser localStorage is unavailable',
  });
};
