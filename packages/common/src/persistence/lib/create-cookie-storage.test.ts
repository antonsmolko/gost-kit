import { afterEach, expect, test, vi } from 'vitest';
import { createCookieStorage } from './create-cookie-storage';

const cookieStorage = createCookieStorage();

afterEach(() => {
  vi.unstubAllGlobals();
});

test('round trips encoded keys and values and expires only the chosen cookie', async () => {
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

  expect(await cookieStorage.get('app')).toBeNull();

  await cookieStorage.set(key, value);

  expect(await cookieStorage.get(key)).toBe(value);

  await cookieStorage.remove(key);

  expect(await cookieStorage.get(key)).toBeNull();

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
  async (maxAge, expected) => {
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

    await storage.set('app', 'data');

    expect(lifetime).toBe(expected);

    await storage.remove('app');

    expect(lifetime).toBe('Max-Age=0');
  },
);

test.each([0, -1, 0.1, NaN])('rejects invalid maxAge %s', (maxAge) => {
  expect(() => {
    return createCookieStorage({ maxAge });
  }).toThrow(/maxAge/);
});
