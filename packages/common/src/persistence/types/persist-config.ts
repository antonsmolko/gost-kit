import type { AnyFn, Rec } from '../../types';
import type { PersistField } from './persist-field';
import type { PersistStorage } from './persist-storage';
import type { PersistError } from './persist-error';

export type PersistConfig<TState> = {
  storage: PersistStorage;
  prefix?: string;
  scopes: {
    [TScope in keyof TState & string]?: {
      storage?: PersistStorage;
      key?: string;
      fields: readonly PersistField<TState[TScope]>[];
      version?: number;
      validate?: AnyFn<[data: Rec], boolean>;
      onError?: AnyFn<[failure: PersistError], void>;
    };
  };
};
