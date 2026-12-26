import type { Rec } from '../../types';
import { readField } from './read-field';
import { replaceField } from './replace-field';
import { validatePersistedValue } from './validate-persisted-value';

export const createProjection = (
  initial: unknown,
  paths: readonly string[][],
) => {
  const selectField = (scope: unknown, path: readonly string[]) => {
    const value = readField(scope, path);

    validatePersistedValue(value, path);

    return value;
  };

  paths.forEach((path) => {
    selectField(initial, path);
  });

  return (scope: unknown) => {
    return paths.reduce<Rec>((acc, path) => {
      return replaceField(acc, path, selectField(scope, path));
    }, {});
  };
};
