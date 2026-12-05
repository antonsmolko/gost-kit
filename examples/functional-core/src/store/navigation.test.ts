import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('creates the browser navigation adapter only once', async () => {
  vi.resetModules();

  const readOrigin = vi.fn(() => {
    return 'https://example.test';
  });
  const pushState = vi.fn();
  const replaceState = vi.fn();

  vi.stubGlobal('window', {
    location: {
      get origin() {
        return readOrigin();
      },
      assign: vi.fn(),
      replace: vi.fn(),
    },
    history: {
      pushState,
      replaceState,
    },
  });

  const { navigation } = await import('./navigation');

  await navigation({
    type: 'NavigateEffect',
    target: 'home',
  });

  await navigation({
    type: 'NavigateEffect',
    target: 'home',
    replace: true,
  });

  expect(readOrigin).toHaveBeenCalledOnce();

  expect(pushState).toHaveBeenCalledExactlyOnceWith(null, '', '/');

  expect(replaceState).toHaveBeenCalledExactlyOnceWith(null, '', '/');
});
