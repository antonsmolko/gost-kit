import type { DependenciesPolicy } from 'eslint-plugin-boundaries';
import type { StoreBoundaryOptions } from './types/store-boundary-options';

/**
 * Append after existing policies; eslint-plugin-boundaries 7.0.0 uses last-match wins.
 * Existing store allowances must be represented by the supplied role selectors.
 */
export const createStoreBoundaryPolicies = ({
  store,
  publicApi,
  stateFactory,
  fcTypes,
  bootstrap,
  components,
  middleware,
  reducers,
  reducerTests,
  compositionRoots,
}: StoreBoundaryOptions): DependenciesPolicy[] => {
  return [
    { disallow: { to: store } },
    {
      from: store,
      allow: { to: store },
    },
    {
      from: components,
      allow: { to: publicApi },
    },
    {
      from: middleware,
      dependency: { kind: 'type' },
      allow: { to: publicApi },
    },
    {
      from: reducers,
      dependency: { kind: 'type' },
      allow: { to: fcTypes },
    },
    {
      from: reducerTests,
      dependency: { kind: 'type' },
      allow: { to: fcTypes },
    },
    {
      from: reducerTests,
      allow: { to: stateFactory },
    },
    {
      from: compositionRoots,
      allow: { to: publicApi },
    },
    {
      from: compositionRoots,
      allow: { to: fcTypes },
    },
    {
      from: compositionRoots,
      allow: { to: stateFactory },
    },
    {
      from: compositionRoots,
      allow: { to: bootstrap },
    },
  ];
};
