import type { ResetOptions } from '../../../fc';
import type { NavigateAction } from '../../../navigation';

export type ResetAction<TState> = {
  type: 'ResetAction';
  payload?: ResetOptions<TState>;
};

export type DestroyAction = { type: 'DestroyAction' };

export type AppAction<TTarget, TState = unknown> =
  NavigateAction<TTarget> | ResetAction<TState> | DestroyAction;
