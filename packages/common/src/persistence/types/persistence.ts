import type { AsyncFn, AsyncNoop } from '../../types';

export type Persistence<TState> = {
  readonly ready: Promise<void>;
  flush: AsyncNoop;
  remove: AsyncFn<[scope: keyof TState & string], void>;
};
