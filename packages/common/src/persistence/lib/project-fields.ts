import type { Rec } from '../../types';
import { readField } from './read-field';
import { replaceField } from './replace-field';

export const projectFields = (scope: unknown, paths: readonly string[][]) => {
  return paths.reduce<Rec>((data, path) => {
    return replaceField(data, path, readField(scope, path));
  }, {});
};
