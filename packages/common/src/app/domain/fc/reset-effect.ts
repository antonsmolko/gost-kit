import type { Lifetime, ResetOptions } from '../../../fc';

export type ResetEffect<TState> = {
  type: 'ResetEffect';
  lifetime?: Lifetime;
  options?: ResetOptions<TState>;
};
