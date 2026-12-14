import type { Rec, ThrowErrorParams } from '../../types';

export type ReportErrorParams = ThrowErrorParams & {
  /** Explicitly selected diagnostic fields; never request or state objects. */
  metadata?: Rec<string | number | boolean>;
};
