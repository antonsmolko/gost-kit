import type { ApiEffect } from '../../../api';
import type { DispatchActionEffect, Trigger } from '../../../fc';
import type { NavigateEffect } from '../../../navigation';
import type { ShowAlertEffect } from './show-alert-effect';

export type AppEffect<
  TPaths extends object,
  TAction extends Trigger,
  TTarget = never,
> =
  | ApiEffect<TPaths, TAction>
  | DispatchActionEffect<TAction>
  | NavigateEffect<TTarget>
  | ShowAlertEffect;
