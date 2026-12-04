import { createApiClient, define } from '@gost-kit/common';

type Paths = {
  '/logout': {
    post: {
      parameters: { header: { Origin: string; 'X-CSRF': '1' } };
      requestBody: { content: { 'application/json': Record<string, never> } };
      responses: { 204: { content?: never } };
    };
  };
};

export const sendConfiguredRequest = async () => {
  const config = define.config<Paths>()({
    headers: { 'X-CSRF': '1' },
    environmentHeaders: { post: ['Origin'] },
  });
  const api = createApiClient(config, {
    baseUrl: new URL('/api', location.origin).href,
  });

  await api.request('post', '/logout', { body: {} });
};
