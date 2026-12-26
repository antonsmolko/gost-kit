import { expect, test } from 'vitest';
import { resolvePaths } from './resolve-paths';

test('splits each unique field once', () => {
  expect(resolvePaths(['status.open', 'page', 'status.open'])).toEqual([
    ['status', 'open'],
    ['page'],
  ]);
});

test('rejects empty segments and excessive depth from untyped callers', () => {
  [
    [],
    [''],
    ['.city'],
    ['orders.'],
    ['status..open'],
    ['a.b.c.d.e.f.g.h.i'],
  ].forEach((fields) => {
    expect(() => {
      return resolvePaths(fields);
    }).toThrow();
  });
});

test('keeps only the parent regardless of order, duplicates or similar names', () => {
  const fields = [
    'filters.city',
    'filters',
    'filters.city',
    'filtersExtra.city',
  ];

  [fields, fields.toReversed()].forEach((selection) => {
    expect(resolvePaths(selection).sort()).toEqual([
      ['filters'],
      ['filtersExtra', 'city'],
    ]);
  });
});

test('rejects invalid child paths even when the parent is selected', () => {
  expect(() => {
    return resolvePaths(['filters', 'filters..city']);
  }).toThrow('Invalid persistence field');
});
