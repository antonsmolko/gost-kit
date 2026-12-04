import createClient from 'openapi-fetch';
import { createApiRequest } from './create-api-request';
import type { ApiClientOptions } from '../types/api-client-options';
import type { ApiConfig } from '../types/api-config';
import type { ApiClientFactory } from '../types/api-client-factory';

export const createApiClient = ((
  configOrOptions: ApiConfig | ApiClientOptions,
  clientOptions?: Omit<ApiClientOptions, 'headers'>,
) => {
  const { mapErrors, onFailure, onRequest, ...options } = clientOptions
    ? {
        ...clientOptions,
        headers: configOrOptions.headers,
      }
    : (configOrOptions as ApiClientOptions);
  const client = createClient(options);

  if (onRequest) {
    client.use({
      onRequest: ({ request }) => {
        onRequest(request);
      },
    });
  }

  return {
    request: createApiRequest(client, {
      mapErrors,
      onFailure,
    }),
  };
}) as ApiClientFactory;
