import type { NavigationParams } from '../../types/navigation-params';

export type NavigateAction<TTarget> = {
  type: 'NavigateAction';
  payload: NavigationParams<TTarget>;
};
