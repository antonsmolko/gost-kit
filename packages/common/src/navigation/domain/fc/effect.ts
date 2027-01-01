import type { EffectLifetime } from '../../../fc';
import type { NavigationParams } from '../../types/navigation-params';

export type NavigateEffect<TTarget> = {
  type: 'NavigateEffect';
  lifetime?: EffectLifetime;
} & NavigationParams<TTarget>;
