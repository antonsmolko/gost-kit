import type { ClientOptions } from 'openapi-fetch';
import type { AppError } from '../../app-error';
import type { ApiFailure } from './api-failure';

export type ApiClientOptions = Omit<ClientOptions, 'baseUrl'> & {
  baseUrl: string;
  /** Mutate the prepared request synchronously. The undefined return type excludes async hooks and request replacement. */
  onRequest?: (params: { request: Request }) => undefined;
  mapErrors?: (body: unknown, response: Response) => AppError[];
  /** Observe the returned failure synchronously. Treat it as read-only. */
  onFailure?: (failure: ApiFailure) => void;
};
