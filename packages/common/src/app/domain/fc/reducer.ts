import type { NavigateAction } from '../../../navigation';

export const appReducer = {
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
