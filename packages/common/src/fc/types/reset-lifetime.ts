import type { EffectLifetime } from './effect-lifetime';

export type ResetLifetime = Exclude<EffectLifetime, 'app'>;
