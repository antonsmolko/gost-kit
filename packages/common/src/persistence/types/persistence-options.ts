import type { AnyFn } from '../../types';
import type { PersistConfig } from './persist-config';

export type PersistenceOptions<TState> = {
  persist: PersistConfig<TState>;
  readState: AnyFn<[], TState>;
  writeState: AnyFn<[state: TState], void>;
};
