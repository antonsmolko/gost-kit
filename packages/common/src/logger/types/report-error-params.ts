import type { Rec, ThrowErrorParams } from '../../types';

export type ReportErrorParams = ThrowErrorParams & {
  /** Expose the entire Error chain only after checking its contents and stacks. */
  preserveCause?: boolean;
  /** Explicitly selected diagnostic fields; never request or state objects. */
  metadata?: Rec<string | number | boolean>;
};
