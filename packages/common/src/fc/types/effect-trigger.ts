import type { EffectLifetime } from './effect-lifetime';
import type { Trigger } from './trigger';

export type EffectTrigger = Trigger & {
  lifetime?: EffectLifetime;
};
