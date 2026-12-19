import { afterEach, expect, test, vi } from 'vitest';
import { createLocalStorage } from './create-local-storage';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('reads, writes and removes one localStorage key', () => {
  const data = new Map([['other', 'keep']]);

  const storage = createLocalStorage();

  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => {
        return data.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        return data.set(key, value);
      },
      removeItem: (key: string) => {
        return data.delete(key);
      },
    },
  });

  expect(storage.get('app')).toBeNull();

  storage.set('app', '{"value":";= %"}');

  expect(storage.get('app')).toBe('{"value":";= %"}');

  storage.remove('app');

  expect(storage.get('app')).toBeNull();

  expect(data.get('other')).toBe('keep');
});

test('does not access storage during setup or use server storage during SSR', () => {
  vi.stubGlobal('window', undefined);

  const storage = createLocalStorage();

  expect(() => {
    return storage.get('app');
  }).toThrow('[local-storage] [get] Browser localStorage is unavailable');
});

test('preserves the cause when the browser blocks storage access', () => {
  const cause = new DOMException('Denied', 'SecurityError');

  vi.stubGlobal('window', {
    get localStorage() {
      throw cause;
    },
  });

  const storage = createLocalStorage();

  expect(() => {
    return storage.remove('app');
  }).toThrow(
    expect.objectContaining({
      message: '[local-storage] [remove] Storage operation failed',
      cause,
    }),
  );
});

test('reports quota errors without a probe write and allows subsequent reads', () => {
  const cause = new DOMException('Full', 'QuotaExceededError');
  const setItem = vi.fn(() => {
    throw cause;
  });

  vi.stubGlobal('window', {
    localStorage: {
      setItem,
      getItem: () => {
        return 'previous';
      },
    },
  });

  const storage = createLocalStorage();

  expect(() => {
    return storage.set('app', 'next');
  }).toThrow(
    expect.objectContaining({
      message: '[local-storage] [set] Storage operation failed',
      cause,
    }),
  );

  expect(storage.get('app')).toBe('previous');

  expect(setItem).toHaveBeenCalledExactlyOnceWith('app', 'next');
});
