import type { AnyFn, Vdx } from '../../types';
import type { NavigateEffect } from '../domain/fc/effect';

export type NavigationAdapter<TTarget> = AnyFn<
  [effect: NavigateEffect<TTarget>],
  Vdx<Promise<void>>
>;
