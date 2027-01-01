import type { AsyncFn } from '../../types';
import type { Dispatch } from './dispatch';
import type { EffectContext } from './effect-context';
import type { Trigger } from './trigger';

export type EffectorHandlers<
  TAction extends Trigger,
  TEffect extends Trigger,
> = {
  [TEffectType in TEffect['type']]: AsyncFn<
    [
      params: Partial<EffectContext> & {
        effect: Extract<TEffect, { type: TEffectType }>;
        dispatch: Dispatch<TAction>;
      },
    ]
  >;
};
