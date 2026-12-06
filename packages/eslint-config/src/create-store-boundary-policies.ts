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
  const policies: DependenciesPolicy[] = [
    { disallow: { to: store } },
    {
      from: store,
      allow: { to: store },
    },
  ];

  if (components && publicApi) {
    policies.push({
      from: components,
      allow: { to: publicApi },
    });
  }

  // Narrow roles must not inherit runtime access from an overlapping component selector.
  [middleware, reducers, reducerTests].forEach((role) => {
    if (role) {
      policies.push({
        from: role,
        disallow: { to: store },
      });
    }
  });

  if (middleware && publicApi) {
    policies.push({
      from: middleware,
      dependency: { kind: 'type' },
      allow: { to: publicApi },
    });
  }

  if (reducers && fcTypes) {
    policies.push({
      from: reducers,
      dependency: { kind: 'type' },
      allow: { to: fcTypes },
    });
  }

  if (reducerTests && fcTypes) {
    policies.push({
      from: reducerTests,
      dependency: { kind: 'type' },
      allow: { to: fcTypes },
    });
  }

  if (reducerTests && stateFactory) {
    policies.push({
      from: reducerTests,
      allow: { to: stateFactory },
    });
  }

  if (compositionRoots) {
    const targets = [publicApi, fcTypes, stateFactory, bootstrap].flatMap(
      (target) => {
        return target ? [{ to: target }] : [];
      },
    );

    if (targets.length) {
      policies.push({
        from: compositionRoots,
        allow: targets,
      });
    }
  }

  return policies;
};
