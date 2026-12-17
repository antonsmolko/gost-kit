import type { PersistField } from './persist-field';
import type { PersistStorage } from './persist-storage';
import type { PersistScope } from './persist-scope';

export type PersistConfig<TState> = {
  storage: PersistStorage;
  prefix?: string;
  scopes: {
    [TScope in keyof TState & string]?: PersistScope<
      PersistField<TState[TScope]>
    >;
  };
};
