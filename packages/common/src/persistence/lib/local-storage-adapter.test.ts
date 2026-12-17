import { afterEach, expect, test, vi } from 'vitest';
import { localStorageAdapter } from './local-storage-adapter';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('reads, writes and removes one localStorage key', async () => {
  const data = new Map([['other', 'keep']]);

  vi.stubGlobal('localStorage', {
    getItem: (key: string) => {
      return data.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      return data.set(key, value);
    },
    removeItem: (key: string) => {
      return data.delete(key);
    },
  });

  expect(await localStorageAdapter.get('app')).toBeNull();

  await localStorageAdapter.set('app', '{"value":";= %"}');

  expect(await localStorageAdapter.get('app')).toBe('{"value":";= %"}');

  await localStorageAdapter.remove('app');

  expect(await localStorageAdapter.get('app')).toBeNull();

  expect(data.get('other')).toBe('keep');
});
