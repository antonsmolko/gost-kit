import type { Lifetime } from '../../../fc';
import type { NavigationParams } from '../../types/navigation-params';

export type NavigateEffect<TTarget> = {
  type: 'NavigateEffect';
  lifetime?: Lifetime;
} & NavigationParams<TTarget>;
