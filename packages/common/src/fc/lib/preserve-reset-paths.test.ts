import { expect, test } from 'vitest';
import { preserveResetPaths } from './preserve-reset-paths';

const ordersState = (city: string, page: number) => {
  return Object.freeze({
    orders: Object.freeze({
      filters: Object.freeze({
        city,
        page,
        query: city,
      }),
      errors: Object.freeze([city]),
    }),
    auth: { token: city },
  });
};

test('combines sibling exclusions without mutating either state', () => {
  const initial = ordersState('', 1);
  const current = ordersState('Riga', 4);
  const paths = [
    ['auth'],
    ['orders', 'filters', 'city'],
    ['orders', 'filters', 'page'],
  ];

  [paths, paths.toReversed()].forEach((order) => {
    const result = preserveResetPaths(initial, current, order);

    expect(result.auth).toBe(current.auth);

    expect(result.orders.filters).toEqual({
      city: 'Riga',
      page: 4,
      query: '',
    });

    expect(result.orders.errors).toBe(initial.orders.errors);
  });
});

test('a parent wins in either order and arrays are preserved by reference', () => {
  const initial = ordersState('', 1);
  const current = ordersState('Riga', 4);
  const paths = [
    ['orders', 'filters'],
    ['orders', 'filters', 'city'],
    ['orders', 'errors'],
  ];

  [paths, paths.toReversed()].forEach((order) => {
    const result = preserveResetPaths(initial, current, order);

    expect(result.orders.filters).toBe(current.orders.filters);

    expect(result.orders.errors).toBe(current.orders.errors);

    expect(result.auth).toBe(initial.auth);
  });
});

test('skips missing or inherited nested keys and array indices', () => {
  const initial = {
    filters: {
      city: '',
      page: 1,
    },
    items: ['default'],
  };
  const current = {
    filters: Object.create(
      { city: 'inherited' },
      { query: { value: 'extra' } },
    ),
    items: ['current'],
  };
  const result = preserveResetPaths(initial, current, [
    ['filters', 'city'],
    ['filters', 'page'],
    ['filters', 'query'],
    ['items', '0'],
  ]);

  expect(result).toBe(initial);
});

test('reuses the parent when the excluded branch already has the default reference', () => {
  const initial = ordersState('', 1);
  const current = {
    orders: {
      filters: initial.orders.filters,
      errors: ['failed'],
    },
  };
  const result = preserveResetPaths(initial, current, [['orders', 'filters']]);

  expect(result.orders).toBe(initial.orders);
});
