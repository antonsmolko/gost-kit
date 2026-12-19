import { readField } from './read-field';

export const fieldsChanged = (
  before: unknown,
  after: unknown,
  paths: readonly string[][],
) => {
  return (
    before !== after &&
    paths.some((path) => {
      return !Object.is(readField(before, path), readField(after, path));
    })
  );
};
