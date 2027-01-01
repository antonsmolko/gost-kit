import type { ResetLifetime } from './reset-lifetime';

export type ResetParameters<TKey extends PropertyKey = PropertyKey> = {
  lifetime?: ResetLifetime;
  excluded?: readonly TKey[];
};
