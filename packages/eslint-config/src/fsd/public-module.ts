import type { fsdModules } from './modules';

export const isPublicFsdModule = (
  module: ReturnType<typeof fsdModules>[number],
): boolean => {
  return (
    module.role !== 'features' ||
    module.path.endsWith('/*') ||
    ('public' in module && module.public === true)
  );
};
