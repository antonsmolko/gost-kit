import { expect, test } from 'vitest';
import { resolvePaths } from './resolve-paths';

test('splits each unique field once', () => {
  expect(resolvePaths(['status.open', 'page', 'status.open'])).toEqual([
    ['status', 'open'],
    ['page'],
  ]);
});

test('rejects empty or unsafe paths from untyped callers', () => {
  [
    [],
    ['__proto__.polluted'],
    ['constructor.name'],
    ['status..open'],
    ['a.b.c.d.e.f.g.h.i'],
  ].forEach((fields) => {
    expect(() => {
      return resolvePaths(fields);
    }).toThrow();
  });
});
