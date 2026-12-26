import { expect, test } from 'vitest';
import { rootReducer } from './reducer';
import { initialState } from './state';

test('global alert actions update application state outside user state', () => {
  const state = initialState();
  const shown = rootReducer(state, {
    scope: 'app',
    type: 'ShowAlertAction',
    payload: {
      type: 'error',
      message: 'Offline',
    },
  });

  expect(shown.state.user).toBe(state.user);

  expect(shown.state.alert?.message).toBe('Offline');
});

test('app navigation preserves the existing alert and user state', () => {
  const state = initialState({
    alert: {
      type: 'error',
      message: 'Offline',
    },
  });
  const result = rootReducer(state, {
    scope: 'app',
    type: 'NavigateAction',
    payload: { target: 'home' },
  });

  expect(result.state).toBe(state);

  expect(result.effects).toEqual([
    {
      type: 'NavigateEffect',
      target: 'home',
    },
  ]);
});
