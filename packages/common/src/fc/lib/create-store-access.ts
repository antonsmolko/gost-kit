import type { Noop } from '../../types';
import type { Dispatch } from '../types/dispatch';
import type { Reset } from '../types/reset';
import type { Trigger } from '../types/trigger';
import type { CapturedLifetime } from './create-effect-lifetimes';

export const createStoreAccess = <TState, TAction extends Trigger>(
  { signal, isCurrent }: CapturedLifetime,
  dispatchAction: Dispatch<TAction>,
  resetState: Reset<TState>,
  destroyStore: Noop,
) => {
  const dispatch: Dispatch<TAction> = async (...args) => {
    if (isCurrent()) {
      await dispatchAction(...args);
    }
  };

  const reset: Reset<TState> = (options) => {
    if (isCurrent()) {
      resetState(options);
    }
  };

  const destroy = () => {
    if (isCurrent()) {
      destroyStore();
    }
  };

  return {
    dispatch,
    reset,
    destroy,
    signal,
  };
};
