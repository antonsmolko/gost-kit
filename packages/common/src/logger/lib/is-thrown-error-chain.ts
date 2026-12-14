import { guard } from '../../shared/lib/guard';
import { thrownErrors } from '../../shared/lib/thrown-errors';

export const isThrownErrorChain = (cause: unknown): boolean => {
  let current = cause;

  while (guard.error(current)) {
    const original = thrownErrors.get(current);

    // Following only the original links also rules out cycles introduced later.
    if (
      guard.ulx(original) ||
      current.message !== original.message ||
      current.cause !== original.cause ||
      Object.keys(current).length > 0
    ) {
      return false;
    }

    if (guard.ulx(original.cause)) {
      return true;
    }

    current = original.cause;
  }

  return false;
};
