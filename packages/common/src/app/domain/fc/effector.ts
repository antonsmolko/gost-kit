import { createApiEffector, type ApiEffect } from '../../../api';
import {
  define,
  type DispatchActionEffect,
  type EffectorHandlers,
  type Trigger,
} from '../../../fc';
import type { NavigateEffect } from '../../../navigation';
import type { AppEffectorOptions } from '../../types/app-effector-options';
import type { ShowAlertEffect } from './show-alert-effect';
import type { ResetEffect } from './reset-effect';
import type { DestroyEffect } from './destroy-effect';
import type { AppEffect } from './effect';

export const createAppEffector = <
  TPaths extends object,
  TAction extends Trigger,
  TTarget = never,
  TState = unknown,
>({
  api,
  navigation,
  onApiFailure,
  showAlert,
}: AppEffectorOptions<TPaths, TTarget, TAction>) => {
  const handlers: EffectorHandlers<TAction, ApiEffect<TPaths, TAction>> &
    EffectorHandlers<
      TAction,
      | DispatchActionEffect<TAction>
      | NavigateEffect<TTarget>
      | ShowAlertEffect
      | ResetEffect<TState>
      | DestroyEffect
    > = {
    ...createApiEffector<TPaths, TAction>(api, { onApiFailure }),
    ResetEffect: async ({ effect, reset }) => {
      if (!reset) {
        throw new TypeError('ResetEffect requires a store runtime');
      }
      reset(effect.options);
    },
    DestroyEffect: async ({ destroy }) => {
      if (!destroy) {
        throw new TypeError('DestroyEffect requires a store runtime');
      }
      destroy();
    },
    DispatchActionEffect: async ({ effect, dispatch }) => {
      await dispatch(effect.action);
    },
    ShowAlertEffect: async ({ effect }) => {
      await showAlert?.(effect.payload);
    },
    NavigateEffect: async ({ effect }) => {
      await navigation(effect);
    },
  };

  // Empty Paths isolates the non-API keyset; the generic API table is checked above.
  handlers satisfies Record<
    AppEffect<object, TAction, TTarget>['type'],
    unknown
  >;

  // Each table is checked above. TypeScript cannot equate the intersection of
  // generic handler tables with the table mapped over their combined effect union.
  return define.effector<TAction, AppEffect<TPaths, TAction, TTarget, TState>>(
    handlers as EffectorHandlers<
      TAction,
      AppEffect<TPaths, TAction, TTarget, TState>
    >,
  );
};
