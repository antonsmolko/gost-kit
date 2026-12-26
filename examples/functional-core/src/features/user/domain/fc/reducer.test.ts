import { expect, test } from 'vitest';
import {
  guard,
  reducing,
  scope,
  type ActionsInScope,
  type Reducer,
} from '@gost-kit/common';
import { userReducer } from './reducer';
import { loadUser } from '../../data/api/load-user';
import { initialState } from '../../../../store/fc/state';
import type { RootState } from '../../../../store/types/state';
import type { RootEffect } from '../../../../store/types/effect';
import type { RootAction } from '../../../../store/types/action';
import type { User } from '../entities/user';

const reducer: Reducer<
  RootState,
  ActionsInScope<RootAction, 'users'>,
  RootEffect
> = reducing({
  users: scope('user', userReducer),
});
const user: User = {
  id: '1',
  name: 'Ada',
  email: 'ada@example.test',
};

test('feature handlers receive and return feature state separately from root state', () => {
  const rootState = initialState();
  const draft = userReducer.SetEmailAction(
    {
      state: rootState.user,
      action: {
        type: 'SetEmailAction',
        payload: { email: user.email },
      },
    },
    rootState,
  );

  expect(draft).toEqual({
    state: {
      ...rootState.user,
      email: user.email,
    },
  });

  expect(rootState.user.email).toBe('');
});

test('setting email returns full state without mutating the previous state', () => {
  const state = initialState();

  Object.freeze(state.user);

  Object.freeze(state);

  const commit = reducer(state, {
    scope: 'users',
    type: 'SetEmailAction',
    payload: { email: user.email },
  });

  expect(commit.state).toEqual({
    ...state,
    user: {
      ...state.user,
      email: user.email,
    },
  });

  expect(commit.state).not.toBe(state);

  expect(commit.effects).toEqual([]);

  expect(state.user.email).toBe('');
});

test('loading describes a request with success and error receivers', () => {
  const state = initialState();
  const commit = reducer(state, {
    scope: 'users',
    type: 'LoadAction',
  });

  expect(commit.state.user.status).toBe('loading');

  expect(state.user.status).toBe('idle');

  expect(commit.effects).toHaveLength(1);

  const effect = commit.effects[0];

  expect(effect.type).toBe('ApiEffect');

  if (effect.type !== 'ApiEffect' || !effect.operation) {
    throw new Error('Expected API description');
  }
  expect(effect.operation).toBe(loadUser);

  expect(effect.operation.method).toBe('post');

  expect(effect.body).toEqual({ email: '' });

  if (guard.ulx(effect.onSuccess)) {
    throw new Error('Expected a request success callback');
  }

  // The root effect erases the callback input; the operation identity is checked above.
  expect(effect.onSuccess(user as never)).toEqual({
    action: 'users/SuccessReceiveAction',
    payload: { response: user },
  });

  if (guard.ulx(effect.onError)) {
    throw new Error('Expected a request error callback');
  }

  expect(
    effect.onError(
      [
        {
          code: 'OFFLINE',
          message: 'Offline',
          path: [],
        },
      ],
      {
        kind: 'network',
        errors: [],
      },
    ),
  ).toEqual({
    action: 'users/ErrorReceiveAction',
    payload: {
      errors: [
        {
          code: 'OFFLINE',
          message: 'Offline',
          path: [],
        },
      ],
    },
  });
});

test('a system error returns a global alert effect', () => {
  const state = initialState();
  const commit = reducer(state, {
    scope: 'users',
    type: 'ErrorReceiveAction',
    payload: {
      errors: [
        {
          code: 'OFFLINE',
          message: 'Offline',
          path: [],
        },
      ],
    },
  });

  expect(commit.state.user.status).toBe('error');

  expect(commit.state.alert).toBeNull();

  expect(commit.effects).toEqual([
    {
      type: 'ShowAlertEffect',
      payload: {
        type: 'error',
        message: 'Offline',
      },
    },
  ]);
});

test('a field error stays in the form without a global alert', () => {
  const errors = [
    {
      code: 'INVALID_EMAIL',
      message: 'Check the email address',
      path: ['email'],
    },
  ];
  const commit = reducer(initialState(), {
    scope: 'users',
    type: 'ErrorReceiveAction',
    payload: { errors },
  });

  expect(commit.state.user.errors).toEqual(errors);

  expect(commit.effects).toEqual([]);
});
