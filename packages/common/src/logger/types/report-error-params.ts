import type { Rec, ThrowErrorParams } from '../../types';

export type ReportErrorParams = ThrowErrorParams & {
  /**
   * Omit to preserve chains created entirely by this copy of throwError.
   * Set false for categories only, or true to expose a reviewed Error chain.
   * Errors from another realm (e.g. an iframe) that fail the local
   * `instanceof Error` check are reported as `unknown` without their stack.
   */
  preserveCause?: boolean;
  /** Explicitly selected diagnostic fields; never request or state objects. */
  metadata?: Rec<string | number | boolean>;
};
