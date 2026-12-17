import type { PersistScope } from './persist-scope';
import type { PersistStorage } from './persist-storage';

export type ResolvedScope<TScope extends string> = PersistScope<string> & {
  scope: TScope;
  storage: PersistStorage;
  key: string;
};
