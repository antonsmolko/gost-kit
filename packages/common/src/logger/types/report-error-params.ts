import type { Rec, ThrowErrorParams } from '../../types';

export type ReportErrorParams = ThrowErrorParams & {
  /**
   * Expose the entire Error chain only after checking its contents and stacks.
   * Errors from another realm (e.g. an iframe) that fail the local
   * `instanceof Error` check are reported as `unknown` without their stack.
   */
  preserveCause?: boolean;
  /** Explicitly selected diagnostic fields; never request or state objects. */
  metadata?: Rec<string | number | boolean>;
};
