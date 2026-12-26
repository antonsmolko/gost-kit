import type { AnyFn } from '../../types';

type IsUnion<TState, TWhole = TState> = TState extends TWhole
  ? [TWhole] extends [TState]
    ? false
    : true
  : never;

type ExcludedKey<TState> =
  true extends IsUnion<TState>
    ? never
    : [TState] extends [object]
      ? TState extends readonly unknown[] | AnyFn
        ? never
        : keyof TState
      : never;

type ResetPath<
  TState,
  TDepth extends unknown[] = [],
> = TDepth['length'] extends 8
  ? never
  : {
      [TKey in ExcludedKey<TState> & string]-?: TKey extends
        '' | `${string}.${string}`
        ? never
        : | TKey
          | `${TKey}.${ResetPath<NonNullable<TState[TKey]>, [...TDepth, unknown]>}`;
    }[ExcludedKey<TState> & string];

export type ResetOptions<TState> = {
  excluded?: readonly (ExcludedKey<TState> | ResetPath<TState>)[];
};
