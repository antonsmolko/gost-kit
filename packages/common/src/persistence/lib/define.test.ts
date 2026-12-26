import { expect, expectTypeOf, test, vi } from 'vitest';
import { define, guard, type PersistConfig } from '../..';
import { createCodec } from './codec';

test('validate sees only selected nested fields and checks their values', () => {
  const initial = {
    pagination: {
      page: 1,
      limit: 10,
      total: 0,
    },
    loading: false,
  };
  const staff = define.persistScope({
    fields: ['pagination.page', 'pagination.limit'],
    validate: (data) => {
      expectTypeOf(data).toEqualTypeOf<{
        pagination: { page: unknown; limit: unknown };
      }>();

      return (
        guard.positiveSafeInteger(data.pagination.page) &&
        guard.positiveSafeInteger(data.pagination.limit)
      );
    },
  });

  expectTypeOf({ staff }).toMatchTypeOf<
    PersistConfig<{ staff: typeof initial }>['scopes']
  >();

  const codec = createCodec(initial, staff);
  const raw = codec.encode(initial);

  expect(codec.restore(raw, initial)).toEqual(initial);

  expect(() => {
    return codec.restore(raw.replace('"page":1', '"page":0'), initial);
  }).toThrow();
});

test('scope paths must belong to the application state', () => {
  const staff = define.persistScope({ fields: ['pagination.unknown'] });

  type State = { staff: { pagination: { page: number } } };

  expectTypeOf({ staff }).not.toMatchTypeOf<PersistConfig<State>['scopes']>();
});

test('validate receives an unknown whole value when a parent covers a child', () => {
  const validate = vi.fn();
  const scope = define.persistScope({
    fields: ['filters.city', 'filters'],
    validate: (data) => {
      expectTypeOf(data.filters).toBeUnknown();

      validate(data);

      return guard.record(data.filters) && guard.string(data.filters.city);
    },
  });
  const state = {
    filters: {
      city: 'Riga',
      query: 'Ada',
    },
  };
  const codec = createCodec(state, scope);
  const raw = codec.encode(state);

  expect(codec.restore(raw, state)).toEqual(state);

  expect(validate).toHaveBeenCalledTimes(2);

  expect(() => {
    return codec.restore('{"version":1,"data":{"filters":null}}', state);
  }).toThrow('Invalid persisted data');
});
