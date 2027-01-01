import { expect, test, vi } from 'vitest';
import { createApiClient } from '../../api';
import type { AppEffect } from '../domain/fc/effect';
import { createAppEffector } from '../domain/fc/effector';
import {
  createErrorAlertEffect,
  createSuccessAlertEffect,
  createWarningAlertEffect,
  createInfoAlertEffect,
} from './create-alert-effect';

type Action = { type: 'Notify' };

const api = createApiClient<object>({ baseUrl: 'https://example.test' });

test.each([
  {
    type: 'error',
    create: createErrorAlertEffect,
  },
  {
    type: 'success',
    create: createSuccessAlertEffect,
  },
  {
    type: 'warning',
    create: createWarningAlertEffect,
  },
  {
    type: 'info',
    create: createInfoAlertEffect,
  },
])('delivers the $type alert only on execution', async ({ type, create }) => {
  const showAlert = vi.fn();
  const handlers = createAppEffector<object, Action>({
    api,
    navigation: () => {},
    showAlert,
  });
  const message = '  Привет!\nSecond line  ';
  const alert: AppEffect<object, Action> = create(message);

  expect(alert).toEqual({
    type: 'ShowAlertEffect',
    payload: {
      type,
      message,
    },
  });

  expect(showAlert).not.toHaveBeenCalled();

  await handlers.ShowAlertEffect({
    effect: alert,
    dispatch: vi.fn(),
  });

  expect(showAlert).toHaveBeenCalledExactlyOnceWith({
    type,
    message,
  });
});
