import ts from 'typescript';
import { join, relative, resolve, sep } from 'node:path';
import { isPublicFsdModule } from './public-module';
import type { fsdModules } from './modules';

const escape = (text: string) => {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
};

/** Alias imports use public barrels even inside their own slice; relative imports stay local. */
export const fsdImportRestrictions = (
  root: string,
  sourceRoot: string,
  modules: ReturnType<typeof fsdModules>,
  owned: string[] = [],
) => {
  const parsed = ts.getParsedCommandLineOfConfigFile(
    join(root, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: () => {
        return;
      },
    },
  );

  return Object.entries(parsed?.options.paths ?? {}).flatMap(
    ([alias, paths]) => {
      const base =
        parsed?.options.baseUrl ??
        (typeof parsed?.options.pathsBasePath === 'string'
          ? parsed.options.pathsBasePath
          : root);
      const destination = paths[0]
        ? relative(root, resolve(base, paths[0])).split(sep).join('/')
        : undefined;

      if (!alias.endsWith('/*') || !destination?.endsWith('/*')) {
        return [];
      }

      const prefix = destination.slice(0, -1);
      const architectural =
        prefix === `${sourceRoot}/` ||
        ['pages', 'widgets', 'features', 'entities', 'shared'].some((layer) => {
          return prefix === `${sourceRoot}/${layer}/`;
        });

      if (!architectural) {
        return [];
      }

      const entries = modules.flatMap((module) => {
        if (
          !module.path.startsWith(prefix) ||
          (!isPublicFsdModule(module) && !owned.includes(module.path))
        ) {
          return [];
        }

        const path = module.path.slice(prefix.length);
        const publicPath = escape(path).replaceAll('\\*', '[^/]+');

        return 'routing' in module && module.routing
          ? [
              publicPath,
              escape(`${path}/${module.routing.replace(/\/index\.ts$/u, '')}`),
            ]
          : [publicPath];
      });

      return entries.length
        ? [
            {
              regex: `^${escape(alias.slice(0, -1))}(?!(?:${entries.join('|')})$).+`,
              message: 'Import the slice through its public index.',
            },
          ]
        : [];
    },
  );
};
