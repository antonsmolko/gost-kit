import { expect, expectTypeOf, test } from 'vitest';
import {
  createApiClient,
  defineApiOperation,
  type ApiClientPaths,
} from '../..';
import { createApiEffectFor } from './effect';
import { createApiEffector } from './effector';
import { define } from '../../../fc/lib/define';
import { effecting } from '../../../fc/lib/effecting';
import type { Effector } from '../../../fc/types/effector';
import type { AppEffect } from '../../../fc/types/app-effect';

type Paths = {
  '/auth/session': {
    get: {
      responses: {
        200: {
          content: {
            'application/json': { id: number; is_superuser: boolean };
          };
        };
      };
    };
  };
  '/auth/logout': {
    post: {
      parameters: { header: { Origin: string; 'X-ASC-CSRF': '1' } };
      requestBody: { content: { 'application/json': Record<string, never> } };
      responses: { 204: { content?: never } };
    };
  };
  '/reports/{id}': {
    post: {
      parameters: {
        path: { id: string };
        query: { dryRun: boolean };
        header: { 'Idempotency-Key': string; 'X-ASC-CSRF': '1' };
      };
      requestBody: { content: { 'application/json': { published: boolean } } };
      responses: { 204: { content?: never } };
    };
  };
};

type Action =
  | { type: 'SessionLoaded'; payload: { label: string } }
  | { type: 'SignedOut' }
  | { type: 'Failed' };

const defaultError = {
  code: 'API',
  message: 'Request failed',
  path: [],
};

const createBrowserApi = (fetch?: (request: Request) => Promise<Response>) => {
  return createApiClient<Paths>()({
    baseUrl: 'https://example.test',
    browser: true,
    headers: { 'x-asc-csrf': '1' },
    ...(fetch && { fetch }),
  });
};

type BrowserPaths = ApiClientPaths<ReturnType<typeof createBrowserApi>>;
type NavigateEffect = { type: 'Navigate'; url: string };
type RootEffect = AppEffect | NavigateEffect;

const createApiEffect = createApiEffectFor<BrowserPaths, Action>();

const operation = defineApiOperation<BrowserPaths>();
const checkSession = operation({
  method: 'get',
  url: '/auth/session',
  mapResponse: (dto) => {
    return { label: String(dto.id) };
  },
});
const logout = operation({
  method: 'post',
  url: '/auth/logout',
});
const report = operation({
  method: 'post',
  url: '/reports/{id}',
});

const loadEffect: RootEffect = createApiEffect(checkSession, {
  defaultError,
  onSuccess: (session) => {
    expectTypeOf(session).toEqualTypeOf<{ label: string }>();

    return {
      action: 'root/SessionLoaded',
      payload: session,
    };
  },
});
const logoutEffect: RootEffect = createApiEffect(logout, {
  body: {},
  defaultError,
  onSuccess: (data) => {
    expectTypeOf(data).toEqualTypeOf<undefined>();

    return { action: 'root/SignedOut' };
  },
  onError: () => {
    return { action: 'root/Failed' };
  },
});

test('one API effector executes mapped GET, logout POST 204 and the failure callback', async () => {
  let failLogout = false;
  const observed: Request[] = [];
  const api = createBrowserApi(async (request) => {
    observed.push(request);

    if (request.method === 'GET') {
      return Response.json({
        id: 42,
        is_superuser: true,
      });
    }

    return new Response(null, { status: failLogout ? 503 : 204 });
  });
  const navigate = define.effector<Action, NavigateEffect>({
    Navigate: async () => {},
  });
  const effector: Effector<Action, RootEffect> = effecting(
    createApiEffector<BrowserPaths, Action>(api),
    navigate,
  );
  const dispatched: unknown[] = [];

  const dispatch: Parameters<typeof effector>[1] = async (...[action]) => {
    dispatched.push(action);
  };

  await effector(loadEffect, dispatch);
  await effector(logoutEffect, dispatch);
  failLogout = true;
  await effector(logoutEffect, dispatch);

  expect(dispatched).toEqual([
    {
      action: 'root/SessionLoaded',
      payload: { label: '42' },
    },
    { action: 'root/SignedOut' },
    { action: 'root/Failed' },
  ]);
  expect(
    observed.map(({ method, url }) => {
      return [method, new URL(url).pathname];
    }),
  ).toEqual([
    ['GET', '/auth/session'],
    ['POST', '/auth/logout'],
    ['POST', '/auth/logout'],
  ]);
  expect(observed[1]?.headers.get('X-ASC-CSRF')).toBe('1');
  expect(await observed[1]?.json()).toEqual({});
});

const checkRequestTypes = async () => {
  const api = createBrowserApi();

  const logoutOptions = { body: {} };

  await api.request('post', '/auth/logout', logoutOptions);
  await api.request<'post', '/auth/logout', typeof logoutOptions>(
    'post',
    '/auth/logout',
    logoutOptions,
  );

  const params = {
    path: { id: 'r1' },
    query: { dryRun: false },
    header: { 'Idempotency-Key': 'k' },
  };
  const body = { published: true };

  await api.request('post', '/reports/{id}', {
    params,
    body,
  });

  const reportEffect: RootEffect = createApiEffect(report, {
    params,
    body,
    defaultError,
  });

  // @ts-expect-error Logout still needs a body.
  await api.request('post', '/auth/logout');

  const withoutHeader = {
    params: {
      path: params.path,
      query: params.query,
    },
    body,
    defaultError,
  };
  const withoutPath = {
    params: {
      query: params.query,
      header: params.header,
    },
    body,
    defaultError,
  };
  const withoutQuery = {
    params: {
      path: params.path,
      header: params.header,
    },
    body,
    defaultError,
  };

  // @ts-expect-error The idempotency key is still required.
  await api.request('post', '/reports/{id}', withoutHeader);
  // @ts-expect-error The path parameter is still required.
  await api.request('post', '/reports/{id}', withoutPath);
  // @ts-expect-error The query parameter is still required.
  await api.request('post', '/reports/{id}', withoutQuery);
  // @ts-expect-error The factory requires the same idempotency key as the direct request.
  createApiEffect(report, withoutHeader);
  // @ts-expect-error The factory requires the same path parameter as the direct request.
  createApiEffect(report, withoutPath);
  // @ts-expect-error The factory requires the same query parameter as the direct request.
  createApiEffect(report, withoutQuery);

  const node = createApiClient<Paths>()({
    baseUrl: 'https://example.test',
    headers: { 'X-ASC-CSRF': '1' },
  });

  // @ts-expect-error Origin is required outside the explicit browser policy.
  await node.request('post', '/auth/logout', { body: {} });

  const browserWithoutCsrf = createApiClient<Paths>()({
    baseUrl: 'https://example.test',
    browser: true,
  });

  // @ts-expect-error Browser policy alone does not supply the application header.
  await browserWithoutCsrf.request('post', '/auth/logout', { body: {} });

  const plain = createApiClient<Paths>({ baseUrl: 'https://example.test' });

  // @ts-expect-error Ordinary unconfigured clients retain the full contract.
  await plain.request('post', '/auth/logout', logoutOptions);
  // @ts-expect-error A client without the selected policy cannot execute relaxed effects.
  createApiEffector<BrowserPaths, Action>(plain);

  const nodeLogout = defineApiOperation<ApiClientPaths<typeof node>>()({
    method: 'post',
    url: '/auth/logout',
  });

  const logoutEffectOptions = {
    ...logoutOptions,
    defaultError,
  };

  const createNodeEffect = createApiEffectFor<
    ApiClientPaths<typeof node>,
    Action
  >();

  // @ts-expect-error A non-browser operation still requires Origin.
  createNodeEffect(nodeLogout, logoutEffectOptions);

  const conditionalHeaders = Math.random() > 0.5 ? { 'X-ASC-CSRF': '1' } : {};
  const conditional = createApiClient<Paths>()({
    baseUrl: 'https://example.test',
    browser: true,
    headers: conditionalHeaders,
  });

  // @ts-expect-error This header is supplied by only one branch.
  await conditional.request('post', '/auth/logout', { body: {} });

  const wrongHeader = createApiClient<Paths>()({
    baseUrl: 'https://example.test',
    browser: true,
    headers: { 'X-ASC-CSRF': 'wrong' },
  });

  // @ts-expect-error A default header with an incompatible value cannot supply this input.
  await wrongHeader.request('post', '/auth/logout', logoutOptions);

  createApiEffect(checkSession, {
    defaultError,
    // @ts-expect-error The bound factory constrains action payloads.
    onSuccess: () => {
      return {
        action: 'root/SessionLoaded',
        payload: { label: 42 },
      };
    },
  });

  const other = defineApiOperation<{
    '/other': { get: { responses: { 204: { content?: never } } } };
  }>()({
    method: 'get',
    url: '/other',
  });

  // @ts-expect-error The bound factory only accepts operations from its schema.
  createApiEffect(other, { defaultError });

  const requiresEmail = defineApiOperation<
    Omit<BrowserPaths, '/auth/session'> & {
      '/auth/session': {
        get: {
          responses: {
            200: {
              content: {
                'application/json': {
                  id: number;
                  is_superuser: boolean;
                  email: string;
                };
              };
            };
          };
        };
      };
    }
  >()({
    method: 'get',
    url: '/auth/session',
    mapResponse: (dto) => {
      return dto.email.toUpperCase();
    },
  });

  // @ts-expect-error Sharing a route does not make an incompatible response schema safe.
  createApiEffect(requiresEmail, {
    defaultError,
  });

  return [reportEffect];
};

test('logout and the root effect type assertions are checked by tsc', () => {
  expect(checkRequestTypes).toBeTypeOf('function');
});

test('fixed headers are local to the client that declares them', async () => {
  const observed: Request[] = [];
  const fetch = async (request: Request) => {
    observed.push(request);

    return new Response(null, { status: 204 });
  };
  const browser = createBrowserApi(fetch);
  const plain = createApiClient<Paths>({
    baseUrl: 'https://example.test',
    fetch,
  });

  await browser.request('post', '/auth/logout', { body: {} });
  await plain.request('get', '/auth/session');

  expect(observed[0]?.headers.get('X-ASC-CSRF')).toBe('1');
  expect(observed[1]?.headers.get('X-ASC-CSRF')).toBeNull();
});
