import { createRequire } from 'node:module';
import { fsdImportRestrictions } from './fsd/import-restrictions';
import type { Linter } from 'eslint';
import boundaries, { type DependenciesPolicy } from 'eslint-plugin-boundaries';
import { resolve } from 'node:path';
import type { ConfigOptions } from './types/config-options';
import { fsdModules } from './fsd/modules';
import { fsdElement } from './fsd/element';
import { fsdLayerPolicies } from './fsd/layer-policies';
import { fsdStorePolicies } from './fsd/store-policies';

export const createFsdConfig = ({
  tsconfigRootDir,
  fsd = {},
  project = {},
}: ConfigOptions): Linter.Config[] => {
  const root = fsd.root ?? 'src';
  const modules = fsdModules(fsd);
  const tsconfig = resolve(tsconfigRootDir, fsd.tsconfig ?? 'tsconfig.json');
  const stores = modules.filter((module) => {
    return module.role === 'store';
  });
  const stands = modules.filter((module) => {
    return module.role === 'stand';
  });
  const final: DependenciesPolicy[] = [];
  const imports = fsdImportRestrictions(
    tsconfigRootDir,
    root,
    modules,
    fsd.stores?.flatMap((store) => {
      return store.features ?? [];
    }),
    tsconfig,
  );
  const resolver = createRequire(import.meta.url).resolve(
    'eslint-import-resolver-typescript',
  );

  if (stores.length) {
    final.push({
      from: {
        file: {
          path: [`${root}/shared/**`, `${fsd.ui ?? `${root}/shared/ui`}/**`],
        },
      },
      disallow: {
        to: fsdElement(
          stores.map((module) => {
            return module.type;
          }),
        ),
      },
    });
  }

  final.push({
    from: { file: { path: `${root}/**` } },
    disallow: {
      to: {
        file: {
          path: [
            'e2e/**',
            ...stands.map((module) => {
              return `${module.path}/**`;
            }),
          ],
        },
      },
    },
  });

  const dependencies = {
    default: 'disallow' as const,
    policies: [
      ...fsdLayerPolicies(modules),
      ...fsdStorePolicies(fsd, modules),
      ...final,
    ],
  };

  const layers: Linter.Config[] = [
    {
      name: 'gost/fsd',
      files: [
        `${root}/**/*.{ts,tsx,svelte}`,
        ...stands.map((module) => {
          return `${module.path}/**/*.{ts,svelte}`;
        }),
      ],
      plugins: { boundaries },
      settings: {
        'boundaries/root-path': tsconfigRootDir,
        'import/resolver': {
          [resolver]: { project: tsconfig },
        },
        'boundaries/elements': modules.map((module) => {
          return {
            type: module.type,
            pattern: module.path,
            partialMatch: false,
            ...(module.path.endsWith('/*') && { capture: ['slice'] }),
          };
        }),
        'boundaries/files': [
          {
            category: 'root',
            pattern: fsd.rootFiles ?? [`${root}/*.{ts,svelte}`],
          },
          {
            category: 'e2e',
            pattern: 'e2e/**',
          },
        ],
      },
      rules: {
        ...(imports.length && {
          'no-restricted-imports': ['error', { patterns: imports }],
        }),
        'boundaries/no-unknown-files': 'error',
        'boundaries/dependencies': ['error', dependencies],
      },
    },
  ];

  if (stands.length) {
    layers.push({
      name: 'gost/fsd/stand',
      files: stands.map((module) => {
        return `${module.path}/**/*.{ts,svelte}`;
      }),
      rules: {
        'boundaries/dependencies': [
          'error',
          {
            ...dependencies,
            checkUnknownLocals: true,
          },
        ],
      },
    });
  }

  if (project.generated?.length) {
    layers.push({
      name: 'gost/fsd/generated-ui',
      files: project.generated.map((pattern) => {
        return [pattern, `${fsd.ui ?? `${root}/shared/ui`}/**`];
      }),
      rules: {
        'no-restricted-imports': 'off',
        'boundaries/no-unknown-files': 'off',
        'boundaries/dependencies': [
          'error',
          {
            default: 'allow',
            policies: final,
          },
        ],
      },
    });
  }

  return layers;
};
