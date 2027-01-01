import type { Noop } from '../../types';
import type { ResetParameters } from './reset-parameters';

export type EffectContext = {
  signal: AbortSignal;
  reset: (options?: ResetParameters) => void;
  destroy: Noop;
};
