import type { FsdOptions } from '../types/fsd-options';
import type { FsdModule } from '../types/fsd-module';

export const fsdModules = ({
  root = 'src',
  ui = `${root}/shared/ui`,
  modules = [],
  stores = [],
}: FsdOptions) => {
  modules.forEach(({ role, path, routing }) => {
    if (
      role === 'features' &&
      (routing === 'index.ts' || routing === '/index.ts')
    ) {
      throw new TypeError(
        `Invalid routing entry "${routing}" for "${path}". Specify a separate entry relative to the feature directory.`,
      );
    }
  });

  const standard: FsdModule[] = [
    {
      path: `${root}/app`,
      role: 'app',
    },
    ...(['pages', 'widgets', 'features', 'entities', 'shared'] as const).map(
      (role) => {
        return {
          path: `${root}/${role}/*`,
          role,
        };
      },
    ),
  ];
  const declared = [
    {
      path: `${ui}/*`,
      role: 'shared-ui' as const,
    },
    ...modules,
    ...stores.map((store) => {
      return {
        path: store.path,
        role: 'store' as const,
      };
    }),
  ].sort((left, right) => {
    return right.path.length - left.path.length;
  });

  return [...declared, ...standard].map((module, index) => {
    return {
      ...module,
      type: `gost-fsd-${index}`,
    };
  });
};
