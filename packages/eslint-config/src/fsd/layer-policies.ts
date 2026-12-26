import { isPublicFsdModule } from './public-module';
import type { DependenciesPolicy } from 'eslint-plugin-boundaries';
import type { fsdModules } from './modules';
import { fsdElement } from './element';

const targets = {
  app: [
    'routing',
    'pages',
    'widgets',
    'features',
    'entities',
    'shared',
    'shared-ui',
    'feature-group',
    'feature-ui',
  ],
  pages: [
    'widgets',
    'features',
    'entities',
    'shared',
    'shared-ui',
    'feature-group',
  ],
  widgets: ['features', 'entities', 'shared', 'shared-ui', 'feature-group'],
  features: ['entities', 'shared', 'shared-ui'],
  entities: ['shared', 'shared-ui'],
  shared: ['shared', 'shared-ui'],
  'shared-ui': ['shared-ui'],
  'feature-group': ['entities', 'shared', 'shared-ui'],
  'feature-ui': ['entities', 'shared', 'shared-ui'],
  middleware: [],
  routing: ['middleware'],
  stand: ['routing', 'shared', 'shared-ui'],
  store: ['shared', 'shared-ui'],
} as const;

export const fsdLayerPolicies = (
  modules: ReturnType<typeof fsdModules>,
): DependenciesPolicy[] => {
  const policies: DependenciesPolicy[] = [];

  modules.forEach((module) => {
    const roles: readonly string[] = targets[module.role];
    const to = modules
      .filter((target) => {
        return roles.includes(target.role) && isPublicFsdModule(target);
      })
      .map((target) => {
        return target.type;
      });

    if (to.length) {
      policies.push({
        from: fsdElement([module.type]),
        allow: { to: fsdElement(to, 'index.ts') },
      });
    }

    if (module.role === 'feature-group' || module.role === 'feature-ui') {
      const nested = modules.filter((target) => {
        return (
          target.role === 'features' &&
          (target.path.startsWith(`${module.path}/`) ||
            (module.role === 'feature-ui' &&
              module.path.startsWith(`${target.path}/`)))
        );
      });

      if (nested.length) {
        policies.push({
          from: fsdElement([module.type]),
          allow: {
            to: fsdElement(
              nested.map((target) => {
                return target.type;
              }),
              'index.ts',
            ),
          },
        });
      }
    }
  });

  const apps = modules.filter((module) => {
    return module.role === 'app';
  });

  policies.push({
    from: { file: { categories: 'root' } },
    allow: {
      to: fsdElement(
        apps.map((module) => {
          return module.type;
        }),
        'index.ts',
      ),
    },
  });

  modules.forEach((module) => {
    const registry =
      module.role === 'stand' && 'routingRegistry' in module
        ? module.routingRegistry
        : undefined;

    if (module.role !== 'app' && !registry) {
      return;
    }

    modules.forEach((feature) => {
      if (
        feature.role === 'features' &&
        'routing' in feature &&
        feature.routing
      ) {
        policies.push({
          from: fsdElement([module.type], registry),
          allow: { to: fsdElement([feature.type], feature.routing) },
        });
      }
    });
  });

  return policies;
};
