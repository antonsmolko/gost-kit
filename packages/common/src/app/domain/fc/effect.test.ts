import { expect, test } from 'vitest';
import { createApiClient } from '../../../api';
import type { TestPaths } from '../../../api/types/api-client.test';
import type { AppEffect } from './effect';
import { createAppEffector } from './effector';

type Action = { type: 'Set'; payload: number };

const checkAppEffects = () => {
  const api = createApiClient<TestPaths>({ baseUrl: 'https://example.test' });
  const effect: AppEffect<TestPaths, Action, 'login'> = {
    type: 'DispatchActionEffect',
    action: {
      action: 'root/Set',
      payload: 1,
    },
  };
  const wrongPayload: AppEffect<TestPaths, Action> = {
    type: 'DispatchActionEffect',
    action: {
      action: 'root/Set',
      // @ts-expect-error forwarded payload must match Action
      payload: 'one',
    },
  };

  // @ts-expect-error enabling navigation requires its adapter
  createAppEffector<TestPaths, Action, 'login'>({ api });

  const document = {
    type: 'NavigateEffect',
    mode: 'document',
    target: '/api/auth/login',
  } as const;
  const documentEffect: AppEffect<TestPaths, Action> = document;
  const navigation = createAppEffector<TestPaths, Action, 'login'>({
    api,
    navigation: () => {},
  });
  // @ts-expect-error only registered route names are accepted
  const unknownRoute: AppEffect<TestPaths, Action, 'login'> = {
    type: 'NavigateEffect',
    target: 'wrong',
  };

  return [effect, wrongPayload, documentEffect, navigation, unknownRoute];
};

test('app effect capabilities and forwarded action types are checked by tsc', () => {
  expect(checkAppEffects).toBeTypeOf('function');
});
