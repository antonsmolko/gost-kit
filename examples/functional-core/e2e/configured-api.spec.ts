import { expect, test } from '@playwright/test';
import type * as ConfiguredApi from './configured-api';

test('browser supplies Origin and the configured client supplies CSRF', async ({
  page,
}) => {
  await page.route('**/api/logout', async (route) => {
    await route.fulfill({ status: 204 });
  });

  await page.goto('/');

  const request = page.waitForRequest('**/api/logout');

  await page.evaluate(async () => {
    const moduleUrl = '/e2e/configured-api.ts';
    const { sendConfiguredRequest }: typeof ConfiguredApi = await import(
      moduleUrl
    );

    await sendConfiguredRequest();
  });

  const sent = await request;

  expect(sent.headers().origin).toBe(new URL(page.url()).origin);

  expect(sent.headers()['x-csrf']).toBe('1');

  expect(sent.postDataJSON()).toEqual({});
});
