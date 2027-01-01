import type { GeneratePaths } from '../../types';
import type { PathKeys } from '../../types/path-keys';
import type { ResetParameters } from './reset-parameters';

// Root keys also include symbols, numbers and literal names containing dots.
export type ResetOptions<TState> = ResetParameters<
  PathKeys<TState> | GeneratePaths<TState>
>;
