import type { CodecContext } from './codec-context';

export type EncodeParams = CodecContext & {
  scope: unknown;
};
