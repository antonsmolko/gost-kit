import type { ResetOptions } from '../../../fc';

export type ResetAction<TState> = {
  type: 'ResetAction';
  payload?: ResetOptions<TState>;
};
