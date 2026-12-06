import type { DependenciesPolicy } from 'eslint-plugin-boundaries';
import type { FsdOptions } from '../types/fsd-options';
import { createStoreBoundaryPolicies } from '../create-store-boundary-policies';
import type { fsdModules } from './modules';
import { fsdElement } from './element';

export const fsdStorePolicies = (
  { stores = [] }: FsdOptions,
  modules: ReturnType<typeof fsdModules>,
): DependenciesPolicy[] => {
  const policies: DependenciesPolicy[] = [];

  stores.forEach((store) => {
    const module = modules.find((candidate) => {
      return candidate.path === store.path && candidate.role === 'store';
    });

    if (!module) {
      return;
    }

    const target = (path?: string) => {
      return fsdElement([module.type], path);
    };
    const role = (paths?: string[]) => {
      return paths?.length ? { file: { path: paths } } : undefined;
    };
    const publicApi = store.publicApi ? target(store.publicApi) : undefined;

    const excluded = modules
      .filter((candidate) => {
        return (
          candidate.role === 'routing' ||
          candidate.role === 'middleware' ||
          stores.some((owner) => {
            return (
              owner.path !== store.path &&
              owner.features?.some((feature) => {
                return (
                  candidate.path === feature ||
                  candidate.path.startsWith(`${feature}/`)
                );
              })
            );
          })
        );
      })
      .map((candidate) => {
        return candidate.type;
      });
    const components = role(store.components);
    const legacy = store.publicConsumers?.length
      ? {
          file: { path: store.publicConsumers },
          ...(excluded.length && { element: { types: { noneOf: excluded } } }),
        }
      : undefined;
    const consumers = [components, legacy].flatMap((consumer) => {
      return consumer ? [consumer] : [];
    });

    policies.push(
      ...createStoreBoundaryPolicies({
        store: target(),
        publicApi,
        stateFactory: store.stateFactory
          ? target(store.stateFactory)
          : undefined,
        fcTypes: store.fcTypes ? target(store.fcTypes) : undefined,
        bootstrap: store.bootstrap ? target(store.bootstrap) : undefined,
        components: consumers.length ? consumers : undefined,
        middleware: role(store.middleware),
        reducers: role(store.reducers),
        reducerTests: role(store.reducerTests),
        compositionRoots: role(store.compositionRoots),
      }),
    );

    const features = modules.filter((feature) => {
      return (
        feature.role === 'features' && store.features?.includes(feature.path)
      );
    });

    if (features.length) {
      policies.push({
        from: target(),
        allow: {
          to: fsdElement(
            features.map((feature) => {
              return feature.type;
            }),
            'index.ts',
          ),
        },
      });
    }

    if (store.sharedFactory?.consumers.length) {
      policies.push({
        from: role(store.sharedFactory.consumers),
        allow: { to: target(store.sharedFactory.file) },
      });
    }
  });

  return policies;
};
