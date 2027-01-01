import type { EffectLifetime } from './effect-lifetime';
import type { DispatchAction } from './dispatch-action';
import type { Trigger } from './trigger';

export type DispatchActionEffect<TAction extends Trigger> = {
  type: 'DispatchActionEffect';
  lifetime?: EffectLifetime;
  action: DispatchAction<TAction>;
};
