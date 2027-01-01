import type { AnyFn } from '../../types';
import type { Store } from '../types/store';
import type { Trigger } from '../types/trigger';
import type { CapturedLifetime } from './create-effect-lifetimes';

type StoreMethods<TState, TAction extends Trigger> = Pick<
  Store<TState, TAction>,
  'dispatch' | 'reset' | 'destroy'
>;

type StoreAccessOptions<TState, TAction extends Trigger> = StoreMethods<
  TState,
  TAction
> & {
  lifetime: CapturedLifetime;
};

export const createStoreAccess = <TState, TAction extends Trigger>({
  lifetime: { signal, isCurrent },
  dispatch,
  reset,
  destroy,
}: StoreAccessOptions<TState, TAction>): StoreMethods<TState, TAction> & {
  signal: AbortSignal;
} => {
  const whenCurrent = <TArgs extends unknown[], TResult>(
    execute: AnyFn<TArgs, TResult>,
    ...args: TArgs
  ) => {
    if (isCurrent()) {
      return execute(...args);
    }
  };

  return {
    signal,

    dispatch: async (...args) => {
      await whenCurrent(dispatch, ...args);
    },

    reset: (options) => {
      whenCurrent(reset, options);
    },

    destroy: () => {
      whenCurrent(destroy);
    },
  };
};
