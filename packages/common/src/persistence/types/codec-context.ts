import type { AnyFn, Rec } from '../../types';

export type CodecContext = {
  version: number;
  select: AnyFn<[scope: unknown], Rec>;
};
