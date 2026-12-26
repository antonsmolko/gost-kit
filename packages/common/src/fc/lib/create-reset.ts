import { guard, report } from '../../shared';
import type { Reset } from '../types/reset';
import type { ResetConfig } from '../types/reset-config';
import { preserveResetPaths } from './preserve-reset-paths';

export const createReset = <TState>({
  initState,
  readState,
  writeState,
  onError,
}: ResetConfig<TState>): Reset<TState> => {
  return (options = {}) => {
    try {
      const { excluded = [] } = options;

      if (!guard.array(excluded)) {
        throw new TypeError('Reset excluded must be an array of keys or paths');
      }

      const initial = initState();

      if (excluded.length === 0) {
        writeState(initial);

        return;
      }

      const current = readState();

      if (!guard.record(current) || !guard.record(initial)) {
        throw new TypeError('Reset exclusions require record state');
      }

      const paths = excluded.map((key) => {
        // A literal root key keeps its meaning even if absent from one state.
        if (
          !guard.string(key) ||
          Object.hasOwn(current, key) ||
          Object.hasOwn(initial, key)
        ) {
          return [key];
        }

        return key.split('.');
      });

      writeState(preserveResetPaths(initial, current, paths));
    } catch (error) {
      report(
        {
          kind: 'reset',
          error,
        },
        onError,
      );
    }
  };
};
