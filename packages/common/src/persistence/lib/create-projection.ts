import type { Rec } from '../../types';
import { fieldGuard } from './field-guard';
import { readField } from './read-field';
import { replaceField } from './replace-field';

export const createProjection = (
  initial: unknown,
  paths: readonly string[][],
  custom: boolean,
) => {
  const fields = paths.map((path) => {
    return {
      path,
      accepts: fieldGuard(readField(initial, path), custom),
    };
  });

  return (scope: unknown) => {
    return fields.reduce<Rec>((data, { path, accepts }) => {
      const value = readField(scope, path);

      if (!accepts(value)) {
        throw new TypeError('Invalid persisted field: ' + path.join('.'));
      }

      return replaceField(data, path, value);
    }, {});
  };
};
