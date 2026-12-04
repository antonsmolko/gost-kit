import createClient from 'openapi-fetch';
import { createApiRequest } from './create-api-request';
import type { ApiClientOptions } from '../types/api-client-options';

export const createApiClient = <TPaths extends object>({
  mapErrors,
  onFailure,
  ...options
}: ApiClientOptions) => {
  const client = createClient<TPaths>(options);

  return {
    request: createApiRequest<TPaths>(client, {
      mapErrors,
      onFailure,
    }),
  };
};
