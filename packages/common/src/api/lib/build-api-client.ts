import createClient from 'openapi-fetch';
import { createApiRequest } from './create-api-request';
import type { ApiClientOptions } from '../types/api-client-options';
import type { apiClientSchema } from '../types/api-client-paths';

export const buildApiClient = <TPaths extends object>({
  mapErrors,
  onFailure,
  ...options
}: ApiClientOptions): {
  request: ReturnType<typeof createApiRequest<TPaths>>;
  readonly [apiClientSchema]?: (paths: TPaths) => TPaths;
} => {
  const client = createClient<TPaths>(options);

  return {
    request: createApiRequest<TPaths>(client, {
      mapErrors,
      onFailure,
    }),
  };
};
