import type { NavigateAction } from '../../../navigation';
import type { ResetAction } from './reset-action';
import type { DestroyAction } from './destroy-action';

export type AppAction<TTarget, TState = unknown> =
  NavigateAction<TTarget> | ResetAction<TState> | DestroyAction;
