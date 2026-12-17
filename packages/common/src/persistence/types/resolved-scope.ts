import type { AnyFn } from '../../types';
import type { CodecOptions } from './codec-options';
import type { PersistError } from './persist-error';
import type { PersistStorage } from './persist-storage';

export type ResolvedScope<TScope extends string> = CodecOptions & {
  scope: TScope;
  storage: PersistStorage;
  key: string;
  onError?: AnyFn<[failure: PersistError], void>;
};
