import { createFsdConfig } from './create-fsd-config';
import type { Linter } from 'eslint';
import ts from 'typescript-eslint';
import { createFrontendConfig } from './create-frontend-config';
import type { ConfigOptions } from './types/config-options';

/** Framework adapters pass their syntax recommendations separately from authored policy. */
export const applyConfigProfiles = (
  options: ConfigOptions,
  layers: Linter.Config[],
  recommended: Linter.Config[] = [],
): Linter.Config[] => {
  const architecture = options.profiles?.includes('fsd')
    ? createFsdConfig(options)
    : [];

  const scoped = (configs: Linter.Config[]) => {
    return options.profiles?.length
      ? configs.map((layer) => {
          return {
            ...layer,
            basePath: options.tsconfigRootDir,
          };
        })
      : configs;
  };

  if (!options.profiles?.includes('frontend')) {
    return scoped([...layers, ...architecture]);
  }

  const generated = options.project?.generated ?? [];

  return scoped([
    ...ts.configs.recommendedTypeChecked,
    ...recommended,
    ...layers.map((layer) => {
      return layer.files
        ? {
            ...layer,
            ignores: [...(layer.ignores ?? []), ...generated],
          }
        : layer;
    }),
    ...createFrontendConfig(options),
    ...architecture,
  ]);
};
