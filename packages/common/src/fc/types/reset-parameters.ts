import type { Lifetime } from './lifetime';

export type ResetParameters<TKey extends PropertyKey = PropertyKey> = {
  lifetime?: Exclude<Lifetime, 'app'>;
  excluded?: readonly TKey[];
};
