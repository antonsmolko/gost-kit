import { expect, test, vi } from 'vitest';
import type { Rec } from '../../types';
import type { PersistField } from '../types/persist-field';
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

test('checks the initial path once across writes and reads', () => {
  const page = vi.fn(() => {
    return 1;
  });
  const initial = {
    get page() {
      return page();
    },
  };
  const codec = createCodec(initial, { fields: ['page'] });
  const raw = codec.encode({ page: 2 });

  expect(codec.restore(raw, { page: 1 })).toEqual({ page: 2 });

  expect(page).toHaveBeenCalledTimes(1);
});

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
  const configure = () => {
    return createCodec(defaults, {
      fields,
      version: NaN,
    });
  };

  expect(configure).toThrow(TypeError);

  expect(configure).toThrow(
    '[persistence] [configure] Persistence version must be a finite number',
  );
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

test.each([
  {
    initial: 1,
    next: null,
  },
  {
    initial: null,
    next: 1,
  },
  {
    initial: false,
    next: 'false',
  },
  {
    initial: [],
    next: null,
  },
])(
  'round trips $next without inferring a type from $initial',
  ({ initial, next }) => {
    const state = { value: initial };
    const codec = createCodec(state, { fields: ['value'] });
    const raw = codec.encode({ value: next });

    expect(codec.restore(raw, state)).toEqual({ value: next });
  },
);

test('validate controls the value contract on writes and reads', () => {
  const initial = { userId: 1 };
  const validate = vi.fn(({ userId }: Rec) => {
    return guard.nlx(userId) || guard.number(userId);
  });
  const codec = createCodec(initial, {
    fields: ['userId'],
    validate,
  });
  const raw = codec.encode({ userId: null });

  expect(codec.restore(raw, initial)).toEqual({ userId: null });

  expect(() => {
    return codec.encode({ userId: '123' });
  }).toThrow(/Invalid persisted data/);

  expect(() => {
    return codec.restore('{"version":1,"data":{"userId":"123"}}', initial);
  }).toThrow(/Invalid persisted data/);

  expect(validate).toHaveBeenCalledTimes(4);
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
      page: 2,
      status: null,
    },
    {
      page: 2,
      status: {},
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

test('rejects missing fields during projection', () => {
  expect(() => {
    return createCodec(defaults, { fields: ['status.missing'] });
  }).toThrow('Missing persisted field');
});

test.each([new Set(), new Map(), new Date(), () => {}])(
  'rejects unsupported values in a selected branch (%s)',
  (value) => {
    const codec = createCodec({ filters: {} }, { fields: ['filters'] });

    expect(() => {
      return codec.encode({ filters: { value } });
    }).toThrow(TypeError);
  },
);

test('round-trips own fields with prototype-related names', () => {
  const initial = {
    ['__proto__']: { label: '' },
    constructor: { prototype: { page: 1 } },
  };
  const selected = [
    '__proto__.label',
    'constructor.prototype.page',
  ] satisfies PersistField<typeof initial>[];
  const codec = createCodec(initial, { fields: selected });
  const updated = {
    ['__proto__']: { label: 'saved' },
    constructor: { prototype: { page: 2 } },
  };
  const restored = codec.restore(codec.encode(updated), initial);

  expect(restored).toEqual(updated);

  expect(guard.record(restored) && Object.hasOwn(restored, '__proto__')).toBe(
    true,
  );

  expect(Object.getPrototypeOf(restored)).toBe(Object.prototype);
});

test.each(['constructor.name', '__proto__.label'])(
  'rejects inherited segments in %s',
  (path) => {
    expect(() => {
      return createCodec({}, { fields: [path] });
    }).toThrow('Missing persisted field');
  },
);
