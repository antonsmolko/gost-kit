import { expect, test } from 'vitest';
import { createCodec } from './codec';
import { guard } from '../../shared/lib/guard';

const defaults = {
  status: {
    open: false,
    loading: true,
  },
  page: 1,
};
const fields = ['page', 'status.open'];

test('defaults to version 1 and ignores records from other versions', () => {
  const first = createCodec(defaults, { fields });
  const second = createCodec(defaults, {
    fields,
    version: 2,
  });
  const updated = {
    ...defaults,
    page: 5,
  };
  const raw = first.encode(updated);

  expect(JSON.parse(raw).version).toBe(1);

  expect(first.restore(raw, defaults)).toEqual(updated);

  expect(second.restore(raw, defaults)).toBe(defaults);

  expect(JSON.parse(second.encode(updated)).version).toBe(2);

  expect(second.restore(second.encode(updated), defaults)).toEqual(updated);
});

test('rejects a version that JSON would serialize as null', () => {
  expect(() => {
    return createCodec(defaults, {
      fields,
      version: NaN,
    });
  }).toThrow(/version/);
});

test('changing selected fields does not change the stored version', () => {
  const codec = createCodec(defaults, { fields: ['page'] });
  const raw = createCodec(defaults, { fields }).encode({
    page: 9,
    status: { open: true },
  });

  expect(codec.restore(raw, defaults)).toEqual({
    ...defaults,
    page: 9,
  });
});

test('rejects invalid defaults and validates array items on restore', () => {
  const options = { fields: ['items'] };

  expect(() => {
    return createCodec({ items: [1, 'two'] }, options);
  }).toThrow();

  const codec = createCodec({ items: [1] }, options);

  expect(() => {
    return codec.restore('{"version":1,"data":{"items":["wrong"]}}', defaults);
  }).toThrow();
});

test('rejects invalid data atomically even with the correct version', () => {
  const codec = createCodec(defaults, { fields });
  const saved = JSON.parse(codec.encode(defaults));

  expect(
    codec.restore(
      JSON.stringify({
        ...saved,
        version: 'old',
        data: {
          page: 9,
          status: { open: true },
        },
      }),
      defaults,
    ),
  ).toBe(defaults);

  [
    { page: 2 },
    {
      page: '2',
      status: { open: true },
    },
    {
      status: { open: null },
      page: 2,
    },
    null,
  ].forEach((data) => {
    expect(() => {
      return codec.restore(
        JSON.stringify({
          ...saved,
          data,
        }),
        defaults,
      );
    }).toThrow();
  });

  expect(defaults.status.open).toBe(false);

  expect(() => {
    return codec.restore('{', defaults);
  }).toThrow();
});

test('requires a validator to widen unknown defaults', () => {
  const initial = {
    items: [],
    name: null,
  };
  const options = { fields: ['items', 'name'] };
  const values = {
    items: ['a'],
    name: 'Ada',
  };
  const codec = createCodec(initial, options);

  expect(() => {
    return codec.encode(values);
  }).toThrow();

  const checked = createCodec(initial, {
    ...options,
    validate: (data) => {
      return (
        guard.array(data.items) &&
        data.items.every((item) => {
          return guard.string(item);
        }) &&
        guard.string(data.name)
      );
    },
  });
  const raw = checked.encode(values);

  expect(checked.restore(raw, initial)).toEqual(values);

  expect(() => {
    return checked.restore(raw.replace('"a"', '42'), initial);
  }).toThrow();

  expect(() => {
    return codec.restore(raw, initial);
  }).toThrow();
});

test('rejects unsafe and missing paths', () => {
  [
    '__proto__.polluted',
    'constructor.name',
    'status',
    'status.missing',
    'status..open',
  ].forEach((field) => {
    expect(() => {
      return createCodec(defaults, { fields: [field] });
    }).toThrow();
  });
});
