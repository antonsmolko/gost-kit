import { guard, throwTypeError } from '../../shared';

export const readField = (value: unknown, path: readonly string[]): unknown => {
  const field = path.reduce<unknown>((acc, key) => {
    if (!guard.record(acc) || !Object.hasOwn(acc, key)) {
      return throwTypeError({
        module: 'persistence',
        stage: 'readField',
        message: `Missing persisted field: ${path.join('.')}`,
      });
    }

    return acc[key];
  }, value);

  // Selecting an entire record would include unlisted nested fields.
  if (guard.record(field)) {
    throwTypeError({
      module: 'persistence',
      stage: 'readField',
      message: `Select individual persisted fields: ${path.join('.')}`,
    });
  }

  return field;
};
