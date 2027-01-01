import { createApiClient, guard, type AsyncFn } from '@gost-kit/common';
import type { UserDto } from '../features/user/data/dto/user-dto';
import type { ApiClient } from '../store/types/effect';
import type { Paths } from './paths';

export const createSyntheticApi = (
  operation: AsyncFn<[Pick<UserDto, 'email'>], UserDto>,
): ApiClient => {
  return createApiClient<Paths>({
    baseUrl: 'https://synthetic.invalid',
    mapErrors: (_, response) => {
      return response.status === 422
        ? [
            {
              code: 'INVALID_EMAIL',
              message: 'Check the email address',
              path: ['email'],
            },
          ]
        : [];
    },
    fetch: async (request) => {
      const body: unknown = await request.json();

      if (!guard.record(body) || !guard.string(body.email)) {
        throw new Error('Invalid synthetic request');
      }

      if (body.email === 'limit@example.test') {
        return new Response(null, {
          status: 429,
          headers: { 'Retry-After': '60' },
        });
      }

      if (body.email === 'invalid@example.test') {
        return new Response(null, { status: 422 });
      }

      return Response.json(await operation({ email: body.email }));
    },
  });
};
