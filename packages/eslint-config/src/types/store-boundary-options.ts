import type { DependenciesPolicy } from 'eslint-plugin-boundaries';

/** Entity selectors from the consuming project's boundaries configuration.
 * Only store is required; absent roles or targets grant no external access. */
export type StoreBoundaryOptions = {
  /** Entire store element, including private implementation files. */
  store: NonNullable<DependenciesPolicy['from']>;
  /** Public context API exporting useStore and store types. */
  publicApi?: NonNullable<DependenciesPolicy['from']>;
  /** Root state factory entrypoint, available to reducer tests and composition roots. */
  stateFactory?: NonNullable<DependenciesPolicy['from']>;
  /** FC entrypoints: type-only for reducers/tests; also available to composition roots. */
  fcTypes?: NonNullable<DependenciesPolicy['from']>;
  /** Bootstrap/provider/factory entrypoints used by composition roots. */
  bootstrap?: NonNullable<DependenciesPolicy['from']>;
  /** Business component consumers; normally .svelte files. */
  components?: NonNullable<DependenciesPolicy['from']>;
  /** Middleware receiving the existing store through its context argument. */
  middleware?: NonNullable<DependenciesPolicy['from']>;
  /** Reducer modules consuming root FC types. */
  reducers?: NonNullable<DependenciesPolicy['from']>;
  /** Reducer tests allowed to import the root state factory. */
  reducerTests?: NonNullable<DependenciesPolicy['from']>;
  /** Application assembly modules; may overlap component consumers. */
  compositionRoots?: NonNullable<DependenciesPolicy['from']>;
};
