import type { DispatchConfig } from '../types/dispatch-config';
import type { Dispatch } from '../types/dispatch';
import type { Lifetime } from '../types/lifetime';
import type { Reset } from '../types/reset';
import type { ResetOptions } from '../types/reset-options';
import type { Trigger } from '../types/trigger';
import { createDispatch } from './dispatch';
import { createEffectLifetimes } from './create-effect-lifetimes';

export const createStoreRuntime = <
  TState,
  TAction extends Trigger,
  TEffect extends Trigger & { lifetime?: Lifetime },
>(
  { effector, ...config }: DispatchConfig<TState, TAction, TEffect>,
  applyReset: Reset<TState>,
) => {
  const lifetimes = createEffectLifetimes();
  const { signal: destroyed, destroy } = lifetimes;

  const reset: Reset<TState> = (options) => {
    lifetimes.reset(options?.lifetime);

    if (!destroyed.aborted) {
      applyReset(options);
    }
  };

  const run = createDispatch<TState, TAction, TEffect>({
    ...config,
    effector: async (effect, dispatch) => {
      if (destroyed.aborted) {
        return;
      }

      // Capture at invocation: a preceding ResetEffect can replace the signal.
      const { signal, isCurrent } = lifetimes.capture(effect.lifetime);
      const deliver: Dispatch<TAction> = async (...args) => {
        if (isCurrent()) {
          await dispatch(...args);
        }
      };

      try {
        await effector(effect, deliver, {
          signal,
          reset: (options) => {
            if (isCurrent()) {
              // The action/effect union checks paths before the shared handler erases TState.
              reset(options as ResetOptions<TState>);
            }
          },
          destroy: () => {
            if (isCurrent()) {
              destroy();
            }
          },
        });
      } catch (error) {
        if (isCurrent()) {
          throw error;
        }
      }
    },
  });
  const dispatch: Dispatch<TAction> = async (...args) => {
    if (!destroyed.aborted) {
      await run(...args);
    }
  };

  return {
    dispatch,
    reset,
    destroy,
    signal: destroyed,
  };
};
