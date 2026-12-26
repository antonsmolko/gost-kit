import type { GeneratePaths } from '../../types';
import type { PathKeys } from '../../types/path-keys';

export type ResetOptions<TState> = {
  // Root keys also include symbols, numbers and literal names containing dots.
  excluded?: readonly (PathKeys<TState> | GeneratePaths<TState>)[];
};
