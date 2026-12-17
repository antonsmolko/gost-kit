import { expect, expectTypeOf, test, vi } from 'vitest';
import {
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
    sidebar: {
      key: 'app/sidebar',
      storage,
      fields: ['status.open'],
      onError,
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
    'status.open' | 'status.loading'
  >();

  expectTypeOf<PersistField<string>>().toBeNever();
});
