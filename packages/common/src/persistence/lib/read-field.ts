import { guard, throwTypeError } from '../../shared';

export const readField = (value: unknown, path: readonly string[]): unknown => {
  return path.reduce<unknown>((acc, key) => {
    if (!guard.record(acc) || !Object.hasOwn(acc, key)) {
      return throwTypeError({
        module: 'persistence',
        stage: 'readField',
        message: `Missing persisted field: ${path.join('.')}`,
      });
    }

    return acc[key];
  }, value);
};
