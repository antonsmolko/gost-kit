import type { AnyFn, Rec } from '../../types';
import type { PersistStorage } from './persist-storage';
import type { PersistError } from './persist-error';

export type PersistScope<TField extends string, TData extends Rec = Rec> = {
  storage?: PersistStorage;
  key?: string;
  fields: readonly TField[];
  version?: number;
  validate?: AnyFn<[data: TData], boolean>;
  onError?: AnyFn<[failure: PersistError], void>;
};
