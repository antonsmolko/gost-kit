import type { ResetParameters } from '../../fc';

export const createResetEffect = <const TKey extends PropertyKey = never>(
  options?: ResetParameters<TKey>,
) => {
  return {
    type: 'ResetEffect' as const,
    options,
  };
};
