import { guard, report } from '../../shared';
import type { AnyFn, Vdx } from '../../types';
import type { PersistConfig } from '../types/persist-config';
import type { PersistError } from '../types/persist-error';
import type { Persistence } from '../types/persistence';
import type { PersistenceOptions } from '../types/persistence-options';
import { createCodec } from './codec';

type Section<TState> = {
  save: AnyFn<[before: TState, after: TState, force: boolean], void>;
  flush: AnyFn<[], Promise<void>>;
  remove: AnyFn<[], Promise<void>>;
  ready: Promise<void>;
};

const createSection = <TState, TScope extends keyof TState & string>(
  scope: TScope,
  config: NonNullable<PersistConfig<TState>[TScope]>,
  { readState, writeState }: PersistenceOptions<TState>,
): Section<TState> => {
  const { storage, key, onError } = config;
  const codec = createCodec(readState()[scope], config);
  let edited = false;
  const fail = (operation: PersistError['operation'], error: unknown) => {
    report(
      {
        operation,
        key,
        error,
      },
      onError,
    );
  };
  const hydrate = async () => {
    try {
      const raw = await storage.get(key);

      if (edited || guard.nlx(raw)) {
        return;
      }

      const state = readState();
      const restored = codec.restore(raw, state[scope]);

      if (restored !== state[scope]) {
        writeState({
          ...state,
          [scope]: restored,
        });
      }
    } catch (error) {
      fail('get', error);
    }
  };
  const ready = hydrate();
  let tail = ready;
  const enqueue = (
    operation: 'set' | 'remove',
    run: AnyFn<[], Vdx<Promise<void>>>,
  ) => {
    edited = true;

    tail = tail.then(run).catch((error: unknown) => {
      return fail(operation, error);
    });

    return tail;
  };
  const save = (before: TState, after: TState, force: boolean) => {
    try {
      if (!force && !codec.changed(before[scope], after[scope])) {
        return;
      }
      edited = true;

      const raw = codec.encode(after[scope]);

      void enqueue('set', () => {
        return storage.set(key, raw);
      });
    } catch (error) {
      fail('set', error);
    }
  };

  return {
    ready,
    save,
    flush: () => {
      return tail;
    },
    remove: () => {
      return enqueue('remove', () => {
        return storage.remove(key);
      });
    },
  };
};

export const createPersistence = <TState>(
  options: PersistenceOptions<TState>,
) => {
  const sections = new Map<keyof TState & string, Section<TState>>();

  const scopes = Object.keys(options.persist) as (keyof TState & string)[];
  const initial = options.readState();

  scopes.forEach((scope) => {
    const config = options.persist[scope];

    if (!config) {
      return;
    }

    if (
      !guard.stringFilled(config.key) ||
      !guard.record(initial) ||
      !Object.hasOwn(initial, scope)
    ) {
      throw new TypeError('Persistence requires a scope and a storage key');
    }

    sections.forEach((_, other) => {
      const existing = options.persist[other];

      if (existing?.storage === config.storage && existing.key === config.key) {
        throw new TypeError('Persistence scopes cannot share a storage key');
      }
    });

    sections.set(scope, createSection(scope, config, options));
  });

  const control: Persistence<TState> = {
    ready: Promise.all(
      [...sections.values()].map((section) => {
        return section.ready;
      }),
    ).then(() => {}),
    flush: async () => {
      await Promise.all(
        [...sections.values()].map((section) => {
          return section.flush();
        }),
      );
    },
    remove: async (scope) => {
      const section = sections.get(scope);

      if (!section) {
        throw new TypeError('Unknown persistence scope');
      }
      await section.remove();
    },
  };
  const save = (
    before: TState,
    after: TState,
    excluded?: readonly PropertyKey[],
  ) => {
    sections.forEach((section, scope) => {
      if (!excluded?.includes(scope)) {
        section.save(before, after, !!excluded);
      }
    });
  };

  return {
    control,
    save,
  };
};
