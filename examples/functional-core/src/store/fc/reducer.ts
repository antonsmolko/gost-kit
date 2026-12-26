import {
  appReducer,
  define,
  reducing,
  scope,
  type ActionsInScope,
  type Reducer,
} from '@gost-kit/common';
import type { RootAction } from '../types/action';
import type { RootEffect } from '../types/effect';
import type { RootState } from '../types/state';
import { userReducer } from '../../features/user/domain/fc/reducer';

const appHandlers = define.reducer<
  RootState,
  ActionsInScope<RootAction, 'app'>,
  RootEffect
>()({
  ...appReducer,
  ShowAlertAction: ({ state, action }) => {
    return {
      state: {
        ...state,
        alert: action.payload,
      },
    };
  },
});

export const rootReducer: Reducer<RootState, RootAction, RootEffect> = reducing(
  {
    users: scope('user', userReducer),
    app: appHandlers,
  },
);
