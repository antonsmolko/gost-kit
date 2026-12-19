import type { CodecContext } from './codec-context';

export type RestoreParams = CodecContext & {
  raw: string;
  current: unknown;
  paths: readonly string[][];
};
