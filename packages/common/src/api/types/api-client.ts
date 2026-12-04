import type { createApiRequest } from '../lib/create-api-request';

// Derive the request signature from createApiRequest, shared by both factory forms.
export type ApiClient<TPaths extends object> = {
  request: ReturnType<typeof createApiRequest<TPaths>>;
};
