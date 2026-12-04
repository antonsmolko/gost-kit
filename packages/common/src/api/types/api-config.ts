import type { ApiMethod } from './api-method';

export type ApiConfig = {
  readonly headers?: Readonly<Record<string, string>>;
  readonly environmentHeaders?: Partial<Record<ApiMethod, readonly string[]>>;
};
