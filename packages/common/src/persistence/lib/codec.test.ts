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
const version = (initial: unknown, paths = fields, revision?: number) => {
  const codec = createCodec(initial, {
    fields: paths,
    version: revision,
  });

  return JSON.parse(codec.encode(initial)).version as string;
};

test('versions depend on selected paths, inferred types and optional revision only', () => {
  const original = version(defaults);

  expect(
    version(
      {
        status: {
          open: true,
          other: 'outside',
        },
        page: 5,
      },
      fields.toReversed(),
    ),
  ).toBe(original);

  const fewer = version(defaults, ['page']);

  expect(fewer).not.toBe(original);

  expect(version(defaults, ['page', 'status.loading'])).not.toBe(original);

  expect(
    version({
      ...defaults,
      page: '1',
    }),
  ).not.toBe(original);

  expect(version(defaults, fields, 2)).not.toBe(original);

  expect(version(defaults, fields, 2)).not.toBe(
    version(
      {
        ...defaults,
        page: '1',
      },
      fields,
      2,
    ),
  );

  expect(version({ items: [1] }, ['items'])).toBe(
    version({ items: [7, 8] }, ['items']),
  );

  expect(version({ items: [1] }, ['items'])).not.toBe(
    version({ items: ['1'] }, ['items']),
  );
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
