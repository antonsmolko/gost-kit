import { expect, test, vi } from 'vitest';
import { createNavigationAdapter } from './create-navigation-adapter';

const setup = (allowedDocumentUrls: readonly string[] = []) => {
  const router = {
    push: vi.fn(async (_path: string) => {}),
    replace: vi.fn(async (_path: string) => {}),
  };
  const location = {
    origin: 'https://admin.example.test',
    assign: vi.fn(),
    replace: vi.fn(),
  };
  const adapter = createNavigationAdapter({
    routes: {
      login: {
        path: '/login',
        component: () => {
          return null;
        },
        middleware: () => {
          return true;
        },
      },
      staff: { path: '/staff' },
    },
    router,
    location,
    allowedDocumentUrls,
  });

  return {
    adapter,
    router,
    location,
  };
};

test.each([false, true])(
  'internal navigation uses the registered path with replace=%s',
  async (replace) => {
    const { adapter, router, location } = setup();

    await adapter({
      type: 'NavigateEffect',
      target: 'login',
      replace,
    });

    expect(
      router[replace ? 'replace' : 'push'],
    ).toHaveBeenCalledExactlyOnceWith('/login');

    expect(router[replace ? 'push' : 'replace']).not.toHaveBeenCalled();

    expect(location.assign).not.toHaveBeenCalled();

    expect(location.replace).not.toHaveBeenCalled();
  },
);

test('omitted flags select internal push', async () => {
  const { adapter, router } = setup();

  await adapter({
    type: 'NavigateEffect',
    target: 'staff',
  });

  expect(router.push).toHaveBeenCalledExactlyOnceWith('/staff');
});

test.each([false, true])(
  'allowed external navigation uses the parsed URL with replace=%s',
  async (replace) => {
    const { adapter, router, location } = setup([
      'https://accounts.example.test/login?next=staff#form',
    ]);

    await adapter({
      type: 'NavigateEffect',
      target: 'https://ACCOUNTS.example.test:443/login?next=staff#form',
      mode: 'document',
      replace,
    });

    expect(
      location[replace ? 'replace' : 'assign'],
    ).toHaveBeenCalledExactlyOnceWith(
      'https://accounts.example.test/login?next=staff#form',
    );

    expect(location[replace ? 'assign' : 'replace']).not.toHaveBeenCalled();

    expect(router.push).not.toHaveBeenCalled();

    expect(router.replace).not.toHaveBeenCalled();
  },
);

test.each([
  'https://evil.test',
  'https://accounts.example.test.evil.test',
  'https://sub.accounts.example.test',
  'http://accounts.example.test',
  'https://accounts.example.test:444',
  'https://user:password@accounts.example.test',
  'https://user@accounts.example.test',
  'javascript:alert(1)',
  'data:text/html,test',
  '//accounts.example.test/other',
  '/login',
  'not a URL',
  'https://evil.test\\@accounts.example.test',
])(
  'blocks disallowed or malformed external URL %s before navigation',
  async (target) => {
    const { adapter, router, location } = setup([
      'https://accounts.example.test/login',
    ]);

    await expect(
      adapter({
        type: 'NavigateEffect',
        target,
        mode: 'document',
      }),
    ).rejects.toThrow(Error);

    expect(router.push).not.toHaveBeenCalled();

    expect(router.replace).not.toHaveBeenCalled();

    expect(location.assign).not.toHaveBeenCalled();

    expect(location.replace).not.toHaveBeenCalled();
  },
);

test('external navigation is denied when the allowlist is omitted', async () => {
  const { adapter, location } = setup();

  await expect(
    adapter({
      type: 'NavigateEffect',
      target: 'https://accounts.example.test',
      mode: 'document',
      replace: true,
    }),
  ).rejects.toThrow('not allowed');

  expect(location.replace).not.toHaveBeenCalled();
});

test.each(['javascript:alert(1)', 'data:text/html,test', 'ftp://example.test'])(
  'rejects non-HTTP(S) document targets even when configured: %s',
  async (target) => {
    const { adapter, location } = setup([target]);

    await expect(
      adapter({
        type: 'NavigateEffect',
        mode: 'document',
        target,
      }),
    ).rejects.toThrow('HTTP(S)');

    expect(location.assign).not.toHaveBeenCalled();

    expect(location.replace).not.toHaveBeenCalled();
  },
);

test.each([false, true])(
  'backend endpoint uses document navigation with replace=%s',
  async (replace) => {
    const { adapter, router, location } = setup(['/api/auth/login']);

    await adapter({
      type: 'NavigateEffect',
      target: '/api/auth/login',
      mode: 'document',
      replace,
    });

    expect(
      location[replace ? 'replace' : 'assign'],
    ).toHaveBeenCalledExactlyOnceWith(
      'https://admin.example.test/api/auth/login',
    );

    expect(location[replace ? 'assign' : 'replace']).not.toHaveBeenCalled();

    expect(router.push).not.toHaveBeenCalled();

    expect(router.replace).not.toHaveBeenCalled();
  },
);

test.each([
  'https://evil.test/api/auth/login',
  '//evil.test/api/auth/login',
  '/api/auth/login/other',
  '/api/auth/login?redirect=https://evil.test',
  '/api/auth/login#other',
])('exact document allowlist rejects %s', async (target) => {
  const { adapter, location } = setup(['/api/auth/login']);

  await expect(
    adapter({
      type: 'NavigateEffect',
      target,
      mode: 'document',
    }),
  ).rejects.toThrow('not allowed');

  expect(location.assign).not.toHaveBeenCalled();

  expect(location.replace).not.toHaveBeenCalled();
});

test('explicit router mode uses the route name', async () => {
  const { adapter, router } = setup();

  await adapter({
    type: 'NavigateEffect',
    target: 'login',
    mode: 'router',
  });

  expect(router.push).toHaveBeenCalledExactlyOnceWith('/login');
});

test('unknown runtime target is rejected instead of consulting the prototype', async () => {
  const { adapter, router } = setup();

  await expect(
    // @ts-expect-error exercise an untyped caller
    adapter({
      type: 'NavigateEffect',
      target: '__proto__',
    }),
  ).rejects.toThrow(/^\[navigation\] \[router\] Unknown navigation target$/);

  expect(router.push).not.toHaveBeenCalled();
});

test('configuration snapshots prevent later mutation from changing the approved destinations', async () => {
  const urls = ['/api/auth/login'];
  const routes = { login: { path: '/login' } };
  const location = {
    origin: 'https://admin.example.test',
    assign: vi.fn(),
    replace: vi.fn(),
  };
  const router = {
    push: vi.fn(async (_path: string) => {}),
    replace: vi.fn(async (_path: string) => {}),
  };
  const adapter = createNavigationAdapter({
    routes,
    router,
    location,
    allowedDocumentUrls: urls,
  });

  urls.push('https://evil.test');

  routes.login.path = '//evil.test';

  await expect(
    adapter({
      type: 'NavigateEffect',
      target: 'https://evil.test',
      mode: 'document',
    }),
  ).rejects.toThrow('not allowed');

  await adapter({
    type: 'NavigateEffect',
    target: 'login',
  });

  expect(router.push).toHaveBeenCalledExactlyOnceWith('/login');
});

test('document allowlist failures include module and stage', async () => {
  const { adapter } = setup();

  await expect(
    adapter({
      type: 'NavigateEffect',
      mode: 'document',
      target: '/api/auth/login?token=SECRET',
    }),
  ).rejects.toThrow(
    /^\[navigation\] \[document\] Document navigation URL is not allowed$/,
  );
});

test('an absolute authentication URL retains its own origin in the adapter allowlist', async () => {
  const location = {
    origin: 'https://manager.asc.ru',
    assign: vi.fn(),
    replace: vi.fn(),
  };
  const adapter = createNavigationAdapter({
    routes: { login: { path: '/login' } },
    router: {
      push: () => {},
      replace: () => {},
    },
    location,
    allowedDocumentUrls: ['https://signin.asc.ru/api/auth/login'],
  });

  await adapter({
    type: 'NavigateEffect',
    target: 'https://signin.asc.ru/api/auth/login',
    mode: 'document',
  });

  expect(location.assign).toHaveBeenCalledExactlyOnceWith(
    'https://signin.asc.ru/api/auth/login',
  );
});
