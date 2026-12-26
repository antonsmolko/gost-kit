import type { Rec } from '../../types';
import { readField } from './read-field';
import { replaceField } from './replace-field';

export const createProjection = (
  initial: unknown,
  paths: readonly string[][],
) => {
  paths.forEach((path) => {
    readField(initial, path);
  });

  return (scope: unknown) => {
    return paths.reduce<Rec>((acc, path) => {
      return replaceField(acc, path, readField(scope, path));
    }, {});
  };
};
