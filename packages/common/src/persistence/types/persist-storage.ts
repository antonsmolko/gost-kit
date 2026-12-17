import type { AnyFn, Nlx, Vdx } from '../../types';

export type PersistStorage = {
  get: AnyFn<[key: string], Nlx<string> | Promise<Nlx<string>>>;
  set: AnyFn<[key: string, value: string], Vdx<Promise<void>>>;
  remove: AnyFn<[key: string], Vdx<Promise<void>>>;
};
