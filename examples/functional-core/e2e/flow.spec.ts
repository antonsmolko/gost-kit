import { expect, test } from '@playwright/test';

test('component dispatches email and renders the completed request', async ({
  page,
}) => {
  const errors: string[] = [];

  page.on('pageerror', (error) => {
    return errors.push(error.message);
  });

  await page.goto('/');

  await page.getByLabel('Email').fill('ada@example.test');

  await expect(
    page.getByText('Email in state: ada@example.test', { exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Load user' }).click();

  await expect(page.getByRole('status')).toHaveText('Status: loading');

  await expect(page.getByLabel('Email')).toBeDisabled();

  await expect(page.getByRole('button', { name: 'Load user' })).toBeDisabled();

  await expect(
    page.getByRole('heading', { name: 'Ada Lovelace' }),
  ).toBeVisible();

  await expect(
    page.getByText('Loaded email: ada@example.test', { exact: true }),
  ).toBeVisible();

  await expect(page.getByRole('status')).toHaveText('Status: ready');

  await expect(page.getByLabel('Email')).toBeEnabled();

  await expect(page.getByRole('button', { name: 'Load user' })).toBeEnabled();

  expect(errors).toEqual([]);
});

test('request failure shows a global alert and retry can succeed', async ({
  page,
}) => {
  const errors: string[] = [];

  page.on('pageerror', (error) => {
    return errors.push(error.message);
  });

  await page.goto('/');

  await page.getByLabel('Email').fill('error@example.test');

  await page.getByRole('button', { name: 'Load user' }).click();

  await expect(page.getByRole('alert')).toContainText('Could not load user');

  await expect(page.getByRole('status')).toHaveText('Status: error');

  await expect(page.getByLabel('Email')).toBeEnabled();

  await expect(page.getByRole('button', { name: 'Load user' })).toBeEnabled();

  await page.getByLabel('Email').fill('ada@example.test');

  await expect(page.getByRole('alert')).toHaveCount(1);

  await page.getByRole('button', { name: 'Load user' }).click();

  await expect(
    page.getByRole('heading', { name: 'Ada Lovelace' }),
  ).toBeVisible();

  await expect(page.getByRole('status')).toHaveText('Status: ready');

  expect(errors).toEqual([]);
});

test('email validation stays in the form without a global alert', async ({
  page,
}) => {
  await page.goto('/');

  await page.getByLabel('Email').fill('invalid@example.test');

  await page.getByRole('button', { name: 'Load user' }).click();

  await expect(page.locator('form')).toContainText('Check the email address');

  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Home navigates through the app reducer without reloading the form', async ({
  page,
}) => {
  await page.goto('/?from=staff');

  await page.getByLabel('Email').fill('ada@example.test');

  await page.getByRole('button', { name: 'Home' }).click();

  await expect(page).toHaveURL('/');

  await expect(page.getByLabel('Email')).toHaveValue('ada@example.test');
});

test('429 disables the submit button for 60 seconds without retrying automatically', async ({
  page,
}) => {
  await page.clock.install();

  await page.goto('/');

  const button = page.getByRole('button', { name: /Load user|Retry in/ });

  await page.getByLabel('Email').fill('limit@example.test');

  await button.click();

  await expect(button).toHaveText('Retry in 60s');

  await expect(button).toBeDisabled();

  await page.getByLabel('Email').fill('ada@example.test');

  await page.clock.fastForward(59000);

  await expect(button).toHaveText('Retry in 1s');

  await expect(button).toBeDisabled();

  await page.clock.fastForward(1000);

  await expect(button).toHaveText('Load user');

  await expect(button).toBeEnabled();

  await expect(page.getByRole('status')).toHaveText('Status: error');

  await button.click();

  await expect(page.getByRole('status')).toHaveText('Status: ready');
});

test('reloading the page clears the in-memory countdown', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Email').fill('limit@example.test');

  await page.getByRole('button', { name: 'Load user' }).click();

  await expect(page.getByRole('button', { name: /Retry in/ })).toBeDisabled();

  await page.reload();

  await expect(page.getByRole('button', { name: 'Load user' })).toBeEnabled();
});
