import type { AsyncFn } from '../../types';
import type { Dispatch } from './dispatch';
import type { EffectContext } from './effect-context';
import type { Trigger } from './trigger';

export type Effector<
  TAction extends Trigger,
  TEffect extends Trigger,
> = AsyncFn<
  [effect: TEffect, dispatch: Dispatch<TAction>, context?: EffectContext],
  void
>;
