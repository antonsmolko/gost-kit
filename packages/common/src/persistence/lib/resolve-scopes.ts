import { guard } from '../../shared';
import type { PersistenceOptions } from '../types/persistence-options';
import type { PersistStorage } from '../types/persist-storage';
import type { ResolvedScope } from '../types/resolved-scope';

export const resolveScopes = <TState>({
  persist,
  readState,
}: PersistenceOptions<TState>) => {
  const { storage, prefix, scopes } = persist;
  const initial = readState();
  const names = Object.keys(scopes) as (keyof TState & string)[];
  const keys = new Map<PersistStorage, Set<string>>();
  const resolved: ResolvedScope<keyof TState & string>[] = [];

  names.forEach((scope) => {
    const config = scopes[scope];

    if (!config) {
      return;
    }

    const adapter = config.storage ?? storage;
    const name = config.key ?? scope;

    if (
      !adapter ||
      !guard.stringFilled(name) ||
      !guard.record(initial) ||
      !Object.hasOwn(initial, scope)
    ) {
      throw new TypeError('Persistence requires a scope, storage and a key');
    }

    const key = prefix ? prefix + ':' + name : name;
    const used = keys.get(adapter) ?? new Set<string>();

    if (used.has(key)) {
      throw new TypeError('Persistence scopes cannot share a storage key');
    }

    used.add(key);

    keys.set(adapter, used);

    resolved.push({
      ...config,
      scope,
      storage: adapter,
      key,
    });
  });

  return resolved;
};
