import { guard, report } from '../../shared';
import type { ResolvedScope } from '../types/resolved-scope';
import type { PersistError } from '../types/persist-error';
import type { PersistenceOptions } from '../types/persistence-options';
import type { PersistenceSection } from '../types/persistence-section';
import { createCodec } from './codec';
import { createWriteQueue } from './create-write-queue';

export const createSection = <TState, TScope extends keyof TState & string>(
  config: ResolvedScope<TScope>,
  { readState, writeState }: PersistenceOptions<TState>,
): PersistenceSection<TState> => {
  const { scope, storage, key, onError } = config;
  const state = readState();
  const scopeState = state[scope];
  const codec = createCodec(scopeState, config);

  // A local edit, reset or removal takes precedence over a pending read.
  let hasLocalChanges = false;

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

      if (hasLocalChanges || guard.nlx(raw)) {
        return;
      }

      const currentState = readState();
      const currentScope = currentState[scope];
      const restored = codec.restore(raw, currentScope);

      if (restored !== currentScope) {
        writeState({
          ...currentState,
          [scope]: restored,
        });
      }
    } catch (error) {
      fail('get', error);
    }
  };

  const ready = hydrate();
  const { enqueue, flush } = createWriteQueue(ready, fail);

  const save = (before: TState, after: TState, force: boolean) => {
    try {
      if (!force && !codec.changed(before[scope], after[scope])) {
        return;
      }
      hasLocalChanges = true;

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
    flush,
    remove: () => {
      hasLocalChanges = true;

      return enqueue('remove', () => {
        return storage.remove(key);
      });
    },
  };
};
