import { expect, test } from '@playwright/test';
import type * as BrowserApi from './browser-api';

test('logout sends browser Origin and the configured client header', async ({
  page,
}) => {
  await page.route('**/api/auth/**', async (route) => {
    await route.fulfill({ status: 204 });
  });
  await page.goto('/');

  const logoutRequest = page.waitForRequest('**/api/auth/logout');
  const plainRequest = page.waitForRequest('**/api/auth/session');
  const results = await page.evaluate(async (moduleUrl) => {
    const { sendBrowserRequests } = (await import(
      /* @vite-ignore */ moduleUrl
    )) as typeof BrowserApi;

    return sendBrowserRequests();
  }, '/e2e/browser-api.ts');

  const logout = await logoutRequest;
  const plain = await plainRequest;

  expect(
    results.map(({ type }) => {
      return type;
    }),
  ).toEqual(['ok', 'ok']);
  expect(logout.method()).toBe('POST');
  expect(logout.postDataJSON()).toEqual({});
  expect(await logout.headerValue('origin')).toBe(new URL(page.url()).origin);
  expect(await logout.headerValue('x-asc-csrf')).toBe('1');
  expect(await plain.headerValue('x-asc-csrf')).toBeNull();
});
