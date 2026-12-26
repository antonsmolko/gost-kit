import { expect, test } from 'vitest';
import { validatePersistedValue } from './validate-persisted-value';

test('accepts shared JSON values in sibling branches', () => {
  const item = { city: 'Riga' };

  expect(() => {
    validatePersistedValue([item, item, null, false, 1], ['filters']);
  }).not.toThrow();
});

test('rejects cyclic data with the selected path', () => {
  const filters: unknown[] = [];

  filters.push(filters);

  expect(() => {
    validatePersistedValue(filters, ['orders', 'filters']);
  }).toThrow('Expected plain JSON data at orders.filters');
});
