import type { ApiEffect } from '../../../api';
import type {
  DispatchActionEffect,
  EffectLifetime,
  ResetOptions,
  Trigger,
} from '../../../fc';
import type { NavigateEffect } from '../../../navigation';
import type { ShowAlertEffect } from '../../../alerts';

export type ResetEffect<TState> = {
  type: 'ResetEffect';
  lifetime?: EffectLifetime;
  options?: ResetOptions<TState>;
};

export type DestroyEffect = {
  type: 'DestroyEffect';
  lifetime?: EffectLifetime;
};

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
