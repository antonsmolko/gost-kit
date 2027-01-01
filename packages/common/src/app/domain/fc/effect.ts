import type { ApiEffect } from '../../../api';
import type { DispatchActionEffect, Trigger } from '../../../fc';
import type { NavigateEffect } from '../../../navigation';
import type { ShowAlertEffect } from './show-alert-effect';
import type { ResetEffect } from './reset-effect';
import type { DestroyEffect } from './destroy-effect';

export type AppEffect<
  TPaths extends object,
  TAction extends Trigger,
  TTarget = never,
  TState = unknown,
> =
  | ApiEffect<TPaths, TAction>
  | DispatchActionEffect<TAction>
  | NavigateEffect<TTarget>
  | ResetEffect<TState>
  | DestroyEffect
  | ShowAlertEffect;
