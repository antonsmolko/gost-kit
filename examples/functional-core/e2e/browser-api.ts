import { createApiClient } from '@gost-kit/common';

type Paths = {
  '/auth/logout': {
    post: {
      parameters: { header: { Origin: string; 'X-ASC-CSRF': '1' } };
      requestBody: { content: { 'application/json': Record<string, never> } };
      responses: { 204: { content?: never } };
    };
  };
  '/auth/session': {
    get: { responses: { 204: { content?: never } } };
  };
};

export const sendBrowserRequests = async () => {
  const baseUrl = new URL('/api', location.origin).href;
  const auth = createApiClient<Paths>()({
    baseUrl,
    browser: true,
    headers: { 'X-ASC-CSRF': '1' },
  });
  const plain = createApiClient<Paths>({ baseUrl });

  return [
    await auth.request('post', '/auth/logout', { body: {} }),
    await plain.request('get', '/auth/session'),
  ];
};
