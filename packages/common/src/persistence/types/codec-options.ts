import type { AnyFn, Rec } from '../../types';

export type CodecOptions = {
  fields: readonly string[];
  version?: number;
  validate?: AnyFn<[data: Rec], boolean>;
};
