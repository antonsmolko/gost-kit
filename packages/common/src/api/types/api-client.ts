import type { createApiRequest } from '../lib/create-api-request';

export type ApiClient<TPaths extends object> = {
  request: ReturnType<typeof createApiRequest<TPaths>>;
};
