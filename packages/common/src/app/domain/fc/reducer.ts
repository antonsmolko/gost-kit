import type { NavigateAction } from '../../../navigation';
import type { ResetAction } from './action';

export const appReducer = {
  ResetAction: <TState>({ action }: { action: ResetAction<TState> }) => {
    return {
      effects: {
        type: 'ResetEffect' as const,
        options: action.payload,
      },
    };
  },
  DestroyAction: () => {
    return { effects: { type: 'DestroyEffect' as const } };
  },
  NavigateAction: <TTarget>({
    action,
  }: {
    action: NavigateAction<TTarget>;
  }) => {
    return {
      effects: {
        ...action.payload,
        type: 'NavigateEffect' as const,
      },
    };
  },
};
