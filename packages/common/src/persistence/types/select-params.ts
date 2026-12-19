import type { AnyFn, Rec } from '../../types';
import type { CodecOptions } from './codec-options';

export type SelectParams = {
  scope: unknown;
  project: AnyFn<[scope: unknown], Rec>;
  validate: CodecOptions['validate'];
};
