import type { AppError } from '../../app-error';

export type ApiFailure = {
  kind: 'http' | 'network' | 'aborted' | 'contract';
  status?: number;
  /** Earliest retry time in Unix milliseconds for HTTP 429. */
  retryAt?: number;
  errors: AppError[];
};
