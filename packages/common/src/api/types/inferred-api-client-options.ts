import type { ApiClientOptions } from './api-client-options';

export type InferredApiClientOptions = ApiClientOptions & { browser?: boolean };
