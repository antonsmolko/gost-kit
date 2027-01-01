import type { Store, ScopedActions } from '../../../fc';
import type { AppAction } from './action';
import type { ResetEffect } from './reset-effect';
import { createResetEffect } from '../../lib/create-reset-effect';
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

type State = { auth: { user: string }; sidebar: boolean };

const checkReset = (
  store: Store<State, ScopedActions<{ app: AppAction<'home', State> }>>,
) => {
  store.reset({
    excluded: ['auth.user'],
    lifetime: 'session',
  });

  void store.dispatch('app/ResetAction');

  void store.dispatch({
    action: 'app/ResetAction',
    payload: { excluded: ['sidebar'] },
  });

  void store.dispatch('app/DestroyAction');

  // @ts-expect-error App termination requires destroy().
  store.reset({ lifetime: 'app' });

  // @ts-expect-error The same path check applies to actions.
  void store.dispatch('app/ResetAction', { excluded: ['auth.missing'] });

  // @ts-expect-error A destroy action does not accept reset options.
  void store.dispatch('app/DestroyAction', { excluded: ['sidebar'] });

  const valid: ResetEffect<State> = createResetEffect({
    excluded: ['auth.user'],
    lifetime: 'page',
  });
  // @ts-expect-error The reducer contract rejects unknown paths.
  const invalid: ResetEffect<State> = createResetEffect({
    excluded: ['missing'],
  });

  return [valid, invalid];
};

test('checks reset action and effect types without executing invalid calls', () => {
  expect(checkReset).toBeTypeOf('function');
});
