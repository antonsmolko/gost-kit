import { guard, throwTypeError } from '../../shared';

export const validatePersistedValue = (
  value: unknown,
  path: readonly string[],
  ancestors = new WeakSet<object>(),
): void => {
  if (
    guard.nlx(value) ||
    guard.string(value) ||
    guard.boolean(value) ||
    guard.number(value)
  ) {
    return;
  }

  if (
    (!guard.array(value) && !guard.recordPlain(value)) ||
    ancestors.has(value)
  ) {
    return throwTypeError({
      module: 'persistence',
      stage: 'select',
      message: `Expected plain JSON data at ${path.join('.')}`,
    });
  }

  ancestors.add(value);

  Object.values(value).forEach((child) => {
    validatePersistedValue(child, path, ancestors);
  });

  ancestors.delete(value);
};
