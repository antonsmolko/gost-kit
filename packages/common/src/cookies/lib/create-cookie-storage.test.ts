import { afterEach, expect, test, vi } from 'vitest';
import { createCookieStorage } from './create-cookie-storage';

const cookieStorage = createCookieStorage();

afterEach(() => {
  vi.unstubAllGlobals();
});

test('round trips encoded keys and values and expires only the chosen cookie', () => {
  const cookies = new Map([
    ['other', 'keep'],
    ['app2', 'extra'],
  ]);

  vi.stubGlobal('document', {
    get cookie() {
      return [...cookies]
        .map(([key, value]) => {
          return key + '=' + value;
        })
        .join('; ');
    },
    set cookie(line: string) {
      const [pair, ...attributes] = line.split('; ');
      const [key, value] = pair.split('=');

      expect(attributes).toContain('Path=/');

      expect(attributes).toContain('SameSite=Lax');

      if (attributes.includes('Max-Age=0')) {
        cookies.delete(key);

        return;
      }
      cookies.set(key, value);
    },
  });

  const key = 'app /;=панель';
  const value = '{"value":";= %"}';

  expect(cookieStorage.get('app')).toBeNull();

  cookieStorage.set(key, value);

  expect(cookieStorage.get(key)).toBe(value);

  cookieStorage.remove(key);

  expect(cookieStorage.get(key)).toBeNull();

  expect([...cookies.keys()]).toEqual(['other', 'app2']);
});

test('reports browser rejection', () => {
  vi.stubGlobal('document', {
    get cookie() {
      return '';
    },
    set cookie(_value: string) {},
  });

  expect(() => {
    return cookieStorage.set('app', 'data');
  }).toThrow(/Cookie write was not applied/);
});

test.each([
  [undefined, 'Max-Age=31536000'],
  [3600, 'Max-Age=3600'],
  [null, null],
] as const)(
  'uses the configured lifetime %s and always expires on removal',
  (maxAge, expected) => {
    let cookie = '';
    let lifetime;

    vi.stubGlobal('document', {
      get cookie() {
        return cookie;
      },
      set cookie(line: string) {
        lifetime = line.match(/Max-Age=\d+/)?.[0] ?? null;

        cookie = lifetime === 'Max-Age=0' ? '' : line.split(';')[0];
      },
    });

    const storage = createCookieStorage({ maxAge });

    storage.set('app', 'data');

    expect(lifetime).toBe(expected);

    storage.remove('app');

    expect(lifetime).toBe('Max-Age=0');
  },
);

test.each([0, -1, 0.1, NaN])('rejects invalid maxAge %s', (maxAge) => {
  expect(() => {
    return createCookieStorage({ maxAge });
  }).toThrow(/maxAge/);
});

test('defers browser access and identifies each unavailable operation during SSR', () => {
  vi.stubGlobal('document', undefined);

  const storage = createCookieStorage();

  expect(() => {
    return storage.get('app');
  }).toThrow('[cookies] [get] document.cookie is unavailable');

  expect(() => {
    return storage.set('app', 'data');
  }).toThrow('[cookies] [set] document.cookie is unavailable');

  expect(() => {
    return storage.remove('app');
  }).toThrow('[cookies] [remove] document.cookie is unavailable');
});

test('preserves the cause when access to document.cookie is blocked', () => {
  const cause = new DOMException('Denied', 'SecurityError');

  vi.stubGlobal('document', {
    get cookie() {
      throw cause;
    },
  });

  expect(() => {
    return cookieStorage.get('app');
  }).toThrow(
    expect.objectContaining({
      message: '[cookies] [get] Cookie operation failed',
      cause,
    }),
  );
});
