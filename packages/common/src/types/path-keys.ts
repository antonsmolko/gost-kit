import type { AnyFn } from './any-fn';
import type { KnownKeys } from './known-keys';

type IsUnion<TState, TWhole = TState> = TState extends TWhole
  ? [TWhole] extends [TState]
    ? false
    : true
  : never;

export type PathKeys<TState> =
  true extends IsUnion<TState>
    ? never
    : TState extends AnyFn | Date | Iterable<unknown>
      ? never
      : TState extends object
        ? keyof KnownKeys<TState>
        : never;
