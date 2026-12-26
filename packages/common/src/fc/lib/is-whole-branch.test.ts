import { expect, test } from 'vitest';
import { isWholeBranch } from './is-whole-branch';

test.each<[string[][], boolean]>([
  [[['orders']], true],
  [[['orders', 'filters']], false],
  [[['orders'], ['orders', 'filters']], true],
  [[['orders', 'filters'], ['orders']], true],
  [[], false],
])('isWholeBranch(%j) returns %s', (paths, expected) => {
  expect(isWholeBranch(paths)).toBe(expected);
});
