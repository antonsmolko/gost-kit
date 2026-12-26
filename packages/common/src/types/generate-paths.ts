import type { PathKeys } from './path-keys';

type Paths<
  TState,
  TDepth extends unknown[],
  TKey extends keyof TState = PathKeys<TState>,
> = TDepth['length'] extends 8
  ? never
  : TKey extends string
    ? TKey extends '' | `${string}.${string}`
      ? never
      : | TKey
        | `${TKey}.${Paths<NonNullable<TState[TKey]>, [...TDepth, unknown]>}`
    : never;

/** Dot-separated paths to whole branches and individual fields, up to eight segments. */
export type GeneratePaths<TState> = Paths<TState, []>;
