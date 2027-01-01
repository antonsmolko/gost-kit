import type { NavigateAction } from '../../../navigation';
import type { ResetAction } from './reset-action';
import { createResetEffect } from '../../lib/create-reset-effect';
import { createDestroyEffect } from '../../lib/create-destroy-effect';

export const appReducer = {
  ResetAction: <TState>({ action }: { action: ResetAction<TState> }) => {
    return { effects: createResetEffect(action.payload) };
  },
  DestroyAction: () => {
    return { effects: createDestroyEffect() };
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
