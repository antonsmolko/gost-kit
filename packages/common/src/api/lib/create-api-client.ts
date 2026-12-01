import { buildApiClient } from './build-api-client';
import { buildInferredApiClient } from './build-inferred-api-client';
import type { ApiClientOptions } from '../types/api-client-options';

export function createApiClient<TPaths extends object>(): ReturnType<
  typeof buildInferredApiClient<TPaths>
>;

export function createApiClient<TPaths extends object>(
  options: ApiClientOptions,
): ReturnType<typeof buildApiClient<TPaths>>;

export function createApiClient<TPaths extends object>(
  options?: ApiClientOptions,
) {
  if (options) {
    return buildApiClient<TPaths>(options);
  }

  return buildInferredApiClient<TPaths>();
}
