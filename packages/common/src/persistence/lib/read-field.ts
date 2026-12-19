import { guard, throwTypeError } from '../../shared';

export const readField = (value: unknown, path: readonly string[]): unknown => {
  const field = path.reduce<unknown>((current, key) => {
    if (!guard.record(current) || !Object.hasOwn(current, key)) {
      return throwTypeError({
        module: 'persistence',
        stage: 'readField',
        message: `Missing persisted field: ${path.join('.')}`,
      });
    }

    return current[key];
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
