import type { NavigationParams } from '../../types/navigation-params';

export type NavigateEffect<TTarget> = {
  type: 'NavigateEffect';
} & NavigationParams<TTarget>;
