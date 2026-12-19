import { guard, throwTypeError } from '../../shared';
import type { PersistStorage } from '../types/persist-storage';
import type { ResolvedScope } from '../types/resolved-scope';

export const validateScopes = (
  scopes: readonly ResolvedScope<string>[],
  initial: unknown,
) => {
  const keys = new Map<PersistStorage, Set<string>>();

  scopes.forEach(({ scope, storage, key }) => {
    if (
      !storage ||
      !guard.stringFilled(key) ||
      !guard.record(initial) ||
      !Object.hasOwn(initial, scope)
    ) {
      throwTypeError({
        module: 'persistence',
        stage: 'configure',
        message: 'Persistence requires a scope, storage and a key',
      });
    }

    const used = keys.get(storage);

    if (used?.has(key)) {
      throwTypeError({
        module: 'persistence',
        stage: 'configure',
        message: 'Persistence scopes cannot share a storage key',
      });
    }

    if (used) {
      used.add(key);
    } else {
      keys.set(storage, new Set([key]));
    }
  });
};
