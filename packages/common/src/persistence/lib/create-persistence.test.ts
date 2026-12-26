import { expect, expectTypeOf, test, vi } from 'vitest';
import {
  createCookieStorage,
  createLocalStorage,
  createPersistence,
  type PersistStorage,
  type PersistConfig,
  type PersistField,
} from '../..';

const initial = {
  sidebar: {
    status: {
      open: false,
      loading: true,
    },
  },
};
const changed = {
  sidebar: {
    status: {
      open: true,
      loading: false,
    },
  },
};
const setup = (storage: PersistStorage, onError = vi.fn()) => {
  let state = initial;
  const persist: PersistConfig<typeof initial> = {
    storage,
    scopes: {
      sidebar: {
        key: 'app/sidebar',
        fields: ['status.open'],
        onError,
      },
    },
  };
  const instance = createPersistence({
    persist,
    readState: () => {
      return state;
    },
    writeState: (next) => {
      state = next;
    },
  });

  return {
    ...instance,
    onError,
    read: () => {
      return state;
    },
  };
};

test('queues writes and deletion after an outstanding write without touching other keys', async () => {
  const pending = Promise.withResolvers<void>();
  const calls: string[] = [];
  const { control, save } = setup({
    get: () => {
      return null;
    },
    set: async (key, raw) => {
      calls.push(key + String(JSON.parse(raw).data.status.open));

      await pending.promise;
    },
    remove: (key) => {
      calls.push(key);
    },
  });

  await control.ready;

  save(initial, changed);

  save(changed, initial);

  const removal = control.remove('sidebar');

  await Promise.resolve();

  expect(calls).toEqual(['app/sidebartrue']);

  pending.resolve();

  await removal;

  expect(calls).toEqual(['app/sidebartrue', 'app/sidebarfalse', 'app/sidebar']);
});

test('exclusions filter writes independently of force', async () => {
  const set = vi.fn();
  const { control, save } = setup({
    get: () => {
      return null;
    },
    set,
    remove: vi.fn(),
  });

  save(initial, initial, { excluded: [] });

  save(initial, changed, { excluded: ['sidebar'] });

  save(initial, initial, {
    force: true,
    excluded: ['sidebar'],
  });

  await control.flush();

  expect(set).not.toHaveBeenCalled();

  save(initial, initial, { force: true });

  await control.flush();

  expect(set).toHaveBeenCalledExactlyOnceWith(
    'app/sidebar',
    expect.any(String),
  );
});

test('rejects the old exclusions array before queuing any writes', async () => {
  const set = vi.fn();
  const { control, save } = setup({
    get: () => {
      return null;
    },
    set,
    remove: vi.fn(),
  });

  expect(() => {
    // @ts-expect-error JavaScript callers may still pass the old third argument.
    save(initial, changed, ['sidebar']);
  }).toThrow(TypeError);

  await control.flush();

  expect(set).not.toHaveBeenCalled();
});

test('forces only the non-excluded scope when both values are unchanged', async () => {
  const state = {
    ...initial,
    staff: { page: 1 },
  };
  const set = vi.fn();
  const { control, save } = createPersistence({
    readState: () => {
      return state;
    },
    writeState: vi.fn(),
    persist: {
      storage: {
        get: () => {
          return null;
        },
        set,
        remove: vi.fn(),
      },
      scopes: {
        sidebar: { fields: ['status.open'] },
        staff: { fields: ['page'] },
      },
    },
  });

  save(state, state, {
    force: true,
    excluded: ['sidebar'],
  });

  await control.flush();

  expect(set).toHaveBeenCalledExactlyOnceWith('staff', expect.any(String));
});

test('removing a key during hydration prevents a late restore', async () => {
  const pending = Promise.withResolvers<string>();
  const remove = vi.fn();
  const set = vi.fn();
  const source = setup({
    get: () => {
      return null;
    },
    set,
    remove,
  });

  source.save(initial, changed);

  await source.control.flush();

  const { control, read } = setup({
    get: () => {
      return pending.promise;
    },
    set,
    remove,
  });
  const removal = control.remove('sidebar');

  pending.resolve(set.mock.calls[0][1]);

  await removal;

  expect(read()).toBe(initial);

  expect(remove).toHaveBeenCalledWith('app/sidebar');

  expect(set).toHaveBeenCalledTimes(1);
});

test('reports read, write and remove failures without poisoning the queue', async () => {
  const set = vi
    .fn()
    .mockRejectedValueOnce(new Error('quota'))
    .mockResolvedValue(undefined);
  const { control, save, read, onError } = setup({
    get: () => {
      throw new Error('denied');
    },
    set,
    remove: async () => {
      throw new Error('offline');
    },
  });

  await control.ready;

  expect(read()).toBe(initial);

  save(initial, changed);

  await control.remove('sidebar');

  save(changed, initial);

  await control.flush();

  expect(set).toHaveBeenCalledTimes(2);

  expect(
    onError.mock.calls.map(([failure]) => {
      return failure.operation;
    }),
  ).toEqual(['get', 'set', 'remove']);
});

test.each(['{', 'null', '{"version":"old","data":{}}', null])(
  'keeps defaults for invalid or missing %s',
  async (raw) => {
    const { control, read } = setup({
      get: async () => {
        return raw;
      },
      set: vi.fn(),
      remove: vi.fn(),
    });

    await control.ready;

    expect(read()).toBe(initial);
  },
);

test('limits field paths to the configured scope', () => {
  expectTypeOf<PersistField<typeof initial.sidebar>>().toEqualTypeOf<
    'status' | 'status.open' | 'status.loading'
  >();

  expectTypeOf<PersistField<string>>().toBeNever();

  expectTypeOf<'orders..city'>().not.toExtend<
    PersistField<{ orders: { city: string } }>
  >();

  expectTypeOf<
    NonNullable<PersistConfig<typeof initial>['scopes']['sidebar']>['fields']
  >().toEqualTypeOf<readonly ('status' | 'status.open' | 'status.loading')[]>();
});

test.each(['page', 'sidebar'])(
  'prefixes a custom key %s independently on another adapter',
  async (key) => {
    const storage = {
      get: vi.fn().mockReturnValue(null),
      set: vi.fn(),
      remove: vi.fn(),
    };
    const alternate = {
      get: vi.fn().mockReturnValue(null),
      set: vi.fn(),
      remove: vi.fn(),
    };
    const state = {
      ...initial,
      staff: { page: 1 },
    };
    const { control, save } = createPersistence<typeof state>({
      persist: {
        storage,
        prefix: 'admin',
        scopes: {
          sidebar: { fields: ['status.open'] },
          staff: {
            storage: alternate,
            key,
            fields: ['page'],
          },
        },
      },
      readState: () => {
        return state;
      },
      writeState: vi.fn(),
    });

    await control.ready;

    save(state, {
      ...changed,
      staff: { page: 2 },
    });

    await control.flush();

    await control.remove('staff');

    expect(storage.get).toHaveBeenCalledExactlyOnceWith('admin:sidebar');

    expect(storage.set).toHaveBeenCalledExactlyOnceWith(
      'admin:sidebar',
      expect.any(String),
    );

    expect(alternate.get).toHaveBeenCalledExactlyOnceWith(`admin:${key}`);

    expect(alternate.set).toHaveBeenCalledExactlyOnceWith(
      `admin:${key}`,
      expect.any(String),
    );

    expect(alternate.remove).toHaveBeenCalledExactlyOnceWith(`admin:${key}`);

    expect(storage.remove).not.toHaveBeenCalled();
  },
);

test.each([
  ['sidebar', /share a storage key/],
  ['  ', /storage and a key/],
] as const)(
  'rejects invalid key "%s" before reading storage',
  (key, message) => {
    const storage = {
      get: vi.fn(),
      set: vi.fn(),
      remove: vi.fn(),
    };
    const state = {
      ...initial,
      staff: { page: 1 },
    };

    expect(() => {
      return createPersistence<typeof state>({
        persist: {
          storage,
          prefix: 'admin',
          scopes: {
            sidebar: { fields: ['status.open'] },
            staff: {
              storage,
              key,
              fields: ['page'],
            },
          },
        },
        readState: () => {
          return state;
        },
        writeState: vi.fn(),
      });
    }).toThrow(message);

    expect(storage.get).not.toHaveBeenCalled();
  },
);

test('accepts both browser adapters without accessing the browser during setup', () => {
  expectTypeOf(createCookieStorage()).toMatchTypeOf<PersistStorage>();

  expectTypeOf(createLocalStorage()).toMatchTypeOf<PersistStorage>();
});

test('identifies the missing scope when removal is requested without persistence', async () => {
  const { control } = createPersistence<typeof initial>({
    persist: {
      storage: {
        get: vi.fn(),
        set: vi.fn(),
        remove: vi.fn(),
      },
      scopes: {},
    },
    readState: () => {
      return initial;
    },
    writeState: vi.fn(),
  });

  await expect(control.remove('sidebar')).rejects.toThrow(
    '[persistence] [remove] Unknown persistence scope: sidebar',
  );
});

test('writes a changed object and restores it without merging unselected siblings', async () => {
  type State = {
    staff: {
      filters: { city: string; pending?: boolean };
      pagination: { page: number; limit: number };
    };
  };

  const initialState: State = {
    staff: {
      filters: {
        city: 'Rome',
        pending: true,
      },
      pagination: {
        page: 1,
        limit: 20,
      },
    },
  };
  const set = vi.fn();
  const persist = {
    storage: {
      get: vi.fn().mockReturnValue(null),
      set,
      remove: vi.fn(),
    },
    scopes: {
      staff: { fields: ['filters', 'pagination.page'] },
    },
  } as const;
  const options = {
    persist,
    readState: () => {
      return initialState;
    },
    writeState: vi.fn(),
  };
  const { control, save } = createPersistence<State>(options);
  const updated: State = {
    staff: {
      filters: {
        city: 'Riga',
        pending: undefined,
      },
      pagination: {
        page: 1,
        limit: 50,
      },
    },
  };

  save(initialState, updated);

  save(updated, {
    staff: {
      ...updated.staff,
      pagination: {
        page: 1,
        limit: 100,
      },
    },
  });

  await control.flush();

  expect(set).toHaveBeenCalledExactlyOnceWith('staff', expect.any(String));

  const raw = set.mock.calls[0][1];

  expect(JSON.parse(raw).data).toEqual({
    filters: { city: 'Riga' },
    pagination: { page: 1 },
  });

  persist.storage.get.mockReturnValue(raw);

  await createPersistence<State>(options).control.ready;

  expect(options.writeState).toHaveBeenCalledExactlyOnceWith({
    staff: {
      filters: { city: 'Riga' },
      pagination: {
        page: 1,
        limit: 20,
      },
    },
  });
});
