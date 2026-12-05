import { expect, test, vi } from 'vitest';
import { navigateDocument } from './navigate-document';

test.each([false, true])(
  'navigates to a different allowed origin with replace=%s',
  (replace) => {
    const location = {
      origin: 'https://manager.asc.ru',
      assign: vi.fn(),
      replace: vi.fn(),
    };

    navigateDocument({
      target: 'https://signin.asc.ru/login',
      replace,
      origin: location.origin,
      urls: new Set(['https://signin.asc.ru/login']),
      location,
    });

    expect(
      location[replace ? 'replace' : 'assign'],
    ).toHaveBeenCalledExactlyOnceWith('https://signin.asc.ru/login');

    expect(location[replace ? 'assign' : 'replace']).not.toHaveBeenCalled();
  },
);

test('does not navigate to an address absent from the allowlist', () => {
  const location = {
    origin: 'https://manager.asc.ru',
    assign: vi.fn(),
    replace: vi.fn(),
  };

  expect(() => {
    return navigateDocument({
      target: 'https://evil.test/login',
      origin: location.origin,
      urls: new Set(['https://signin.asc.ru/login']),
      location,
    });
  }).toThrow('[navigation] [document] Document navigation URL is not allowed');

  expect(location.assign).not.toHaveBeenCalled();

  expect(location.replace).not.toHaveBeenCalled();
});
