import type { DispatchConfig } from '../types/dispatch-config';
import type { Effector } from '../types/effector';
import type { EffectTrigger } from '../types/effect-trigger';
import type { Reset } from '../types/reset';
import type { EffectContext } from '../types/effect-context';
import type { Trigger } from '../types/trigger';
import { createDispatch } from './dispatch';
import { createEffectLifetimes } from './create-effect-lifetimes';
import { createStoreAccess } from './create-store-access';

export const createStoreRuntime = <
  TState,
  TAction extends Trigger,
  TEffect extends EffectTrigger,
>(
  { effector, ...config }: DispatchConfig<TState, TAction, TEffect>,
  applyReset: Reset<TState>,
) => {
  const lifetimes = createEffectLifetimes();
  const { signal: destroyed, destroy } = lifetimes;

  const resetState: Reset<TState> = (options) => {
    lifetimes.reset(options?.lifetime);

    if (!destroyed.aborted) {
      applyReset(options);
    }
  };

  const executeEffect: Effector<TAction, TEffect> = async (
    effect,
    dispatch,
  ) => {
    // Capture at invocation: a preceding ResetEffect can replace the signal.
    const lifetime = lifetimes.capture(effect.lifetime);

    if (!lifetime.isCurrent()) {
      return;
    }

    const { dispatch: effectDispatch, ...context } = createStoreAccess(
      lifetime,
      dispatch,
      resetState,
      destroy,
    );

    try {
      // The action/effect union checks reset paths before EffectContext erases TState.
      await effector(effect, effectDispatch, context as EffectContext);
    } catch (error) {
      if (lifetime.isCurrent()) {
        throw error;
      }
    }
  };

  const dispatch = createDispatch<TState, TAction, TEffect>({
    ...config,
    effector: executeEffect,
  });

  return createStoreAccess(
    lifetimes.capture('app'),
    dispatch,
    resetState,
    destroy,
  );
};
