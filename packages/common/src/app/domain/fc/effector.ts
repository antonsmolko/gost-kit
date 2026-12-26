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
import type { AppEffect } from './effect';

export const createAppEffector = <
  TPaths extends object,
  TAction extends Trigger,
  TTarget = never,
>({
  api,
  navigation,
  onApiFailure,
  showAlert,
}: AppEffectorOptions<TPaths, TTarget, TAction>) => {
  const handlers: EffectorHandlers<TAction, ApiEffect<TPaths, TAction>> &
    EffectorHandlers<
      TAction,
      DispatchActionEffect<TAction> | NavigateEffect<TTarget> | ShowAlertEffect
    > = {
    ...createApiEffector<TPaths, TAction>(api, { onApiFailure }),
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
  return define.effector<TAction, AppEffect<TPaths, TAction, TTarget>>(
    handlers as EffectorHandlers<TAction, AppEffect<TPaths, TAction, TTarget>>,
  );
};
