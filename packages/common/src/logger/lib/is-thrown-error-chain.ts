import { guard } from '../../shared/lib/guard';
import { thrownErrors } from '../../shared/lib/thrown-errors';

const diagnosticKeys = new Set<PropertyKey>(['message', 'cause', 'stack']);

const isOriginalError = (error: Error) => {
  const original = thrownErrors.get(error);

  if (
    guard.ulx(original) ||
    Object.getPrototypeOf(error) !== original.prototype
  ) {
    return false;
  }

  const message = Object.getOwnPropertyDescriptor(error, 'message');
  const cause = Object.getOwnPropertyDescriptor(error, 'cause');
  const stack = Object.getOwnPropertyDescriptor(error, 'stack');

  // Inspect descriptors before reading the native stack. User getters can throw.
  return (
    message?.value === original.message &&
    !!cause &&
    'value' in cause &&
    cause.value === original.cause &&
    stack?.get === original.stackGetter &&
    error.stack === original.stack &&
    Reflect.ownKeys(error).every((key) => {
      return diagnosticKeys.has(key);
    })
  );
};

export const isThrownErrorChain = (cause: unknown): boolean => {
  let current = cause;

  while (guard.error(current) && isOriginalError(current)) {
    if (guard.ulx(current.cause)) {
      return true;
    }

    current = current.cause;
  }

  return false;
};
