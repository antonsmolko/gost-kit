import type { AnyFn, AsyncNoop } from '../../types';

export type PersistenceSection<TState> = {
  readonly ready: Promise<void>;
  save: AnyFn<[before: TState, after: TState, force: boolean], void>;
  flush: AsyncNoop;
  remove: AsyncNoop;
};
