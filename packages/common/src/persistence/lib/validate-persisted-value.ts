import { guard, throwTypeError } from '../../shared';

export const validatePersistedValue = (
  value: unknown,
  path: readonly string[],
  ancestors = new WeakSet<object>(),
): void => {
  if (guard.jsonPrimitive(value)) {
    return;
  }

  const isArray = guard.array(value);

  if ((!isArray && !guard.recordPlain(value)) || ancestors.has(value)) {
    return throwTypeError({
      module: 'persistence',
      stage: 'select',
      message: `Expected plain JSON data at ${path.join('.')}`,
    });
  }

  ancestors.add(value);

  Object.values(value).forEach((child) => {
    // JSON.stringify omits undefined object properties but turns array entries into null.
    if (!isArray && guard.ulx(child)) {
      return;
    }

    validatePersistedValue(child, path, ancestors);
  });

  ancestors.delete(value);
};
