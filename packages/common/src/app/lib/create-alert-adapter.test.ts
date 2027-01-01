import { expect, test, vi } from 'vitest';
import { createApiClient } from '../../api';
import { createAppEffector } from '../domain/fc/effector';
import { createAlertAdapter } from './create-alert-adapter';
import {
  createErrorAlertEffect,
  createWarningAlertEffect,
} from './create-alert-effect';

const message = 'Session check failed';
const alert = createErrorAlertEffect(message).payload;

test('two failed session checks execute both effects but show one unchanged message', async () => {
  const show = vi.fn();
  const handlers = createAppEffector<object, { type: 'CheckSession' }>({
    api: createApiClient<object>({ baseUrl: 'https://example.test' }),
    navigation: () => {},
    showAlert: createAlertAdapter(show),
  });
  const sessionFailed = () => {
    return handlers.ShowAlertEffect({
      effect: createErrorAlertEffect(message),
      dispatch: vi.fn(),
    });
  };

  await sessionFailed();

  await sessionFailed();

  expect(show).toHaveBeenCalledExactlyOnceWith(
    {
      type: 'error',
      message,
    },
    expect.any(Function),
  );
});

test('different messages, types and application instances are independent', async () => {
  const show = vi.fn();
  const first = createAlertAdapter(show);
  const second = createAlertAdapter(show);

  await first(alert);

  await first(createWarningAlertEffect(message).payload);

  await first(createErrorAlertEffect('Another error').payload);

  await second(alert);

  expect(show).toHaveBeenCalledTimes(4);
});

test('manual dismissal and automatic expiry both allow the next notification', async () => {
  const show = vi.fn<Parameters<typeof createAlertAdapter>[0]>();
  const notify = createAlertAdapter(show);

  await notify(alert);

  const dismiss = show.mock.calls[0][1];

  dismiss();

  await notify(alert);

  const expire = show.mock.calls[1][1];

  dismiss();

  await notify(alert);

  expect(show).toHaveBeenCalledTimes(2);

  expire();

  await notify(alert);

  expect(show).toHaveBeenCalledTimes(3);
});

test('an in-flight display blocks repeats and a failed display allows retry', async () => {
  const pending = Promise.withResolvers<void>();
  const show = vi.fn().mockReturnValueOnce(pending.promise);
  const notify = createAlertAdapter(show);
  const first = notify(alert);

  await notify(alert);

  expect(show).toHaveBeenCalledTimes(1);

  const error = new Error('Display failed');

  pending.reject(error);

  await expect(first).rejects.toBe(error);

  await notify(alert);

  expect(show).toHaveBeenCalledTimes(2);
});
