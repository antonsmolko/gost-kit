import { guard } from '../../shared';
import type { PersistConfig } from '../types/persist-config';
import type { ResolvedScope } from '../types/resolved-scope';

export const resolveScopes = <TState>({
  storage,
  prefix,
  scopes,
}: PersistConfig<TState>): ResolvedScope<keyof TState & string>[] => {
  const names = Object.keys(scopes) as (keyof TState & string)[];

  return names.flatMap((scope) => {
    const config = scopes[scope];

    if (!config) {
      return [];
    }

    const name = config.key ?? scope;

    // A prefix must not turn a blank key into a valid one.
    const key = prefix && guard.stringFilled(name) ? `${prefix}:${name}` : name;

    return {
      ...config,
      scope,
      storage: config.storage ?? storage,
      key,
    };
  });
};
