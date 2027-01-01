import { expect, test } from 'vitest';
import { reducing, type ScopedActions } from '../../../fc';
import type { AppEffect } from './effect';
import type { AppAction } from './action';
import { appReducer } from './reducer';

type RouteName = 'home' | 'staff';
type Action = ScopedActions<{ app: AppAction<RouteName> }>;

const state = Object.freeze({ email: 'ada@example.test' });
const reducer = reducing<
  typeof state,
  Action,
  AppEffect<object, Action, RouteName>
>({
  app: appReducer,
});

test.each([
  { target: 'home' },
  {
    mode: 'router',
    target: 'staff',
    replace: true,
  },
  {
    mode: 'document',
    target: '/api/auth/login',
    replace: false,
  },
] as const)(
  'NavigateAction preserves state and produces one effect for %j',
  (payload) => {
    const result = reducer(state, {
      scope: 'app',
      type: 'NavigateAction',
      payload,
    });

    expect(result.state).toBe(state);

    expect(result.effects).toEqual([
      {
        ...payload,
        type: 'NavigateEffect',
      },
    ]);
  },
);
