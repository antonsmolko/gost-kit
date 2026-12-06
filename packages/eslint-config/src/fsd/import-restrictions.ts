import ts from 'typescript';
import { join } from 'node:path';
import type { fsdModules } from './modules';

const escape = (text: string) => {
  return text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
};

/** Alias imports use public barrels even inside their own slice; relative imports stay local. */
export const fsdImportRestrictions = (
  root: string,
  sourceRoot: string,
  modules: ReturnType<typeof fsdModules>,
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
      const destination = paths[0]?.replace(/^\.\//u, '');

      if (!alias.endsWith('/*') || !destination?.endsWith('/*')) {
        return [];
      }

      const prefix = destination.slice(0, -1);
      const architectural = [
        'pages',
        'widgets',
        'features',
        'entities',
        'shared',
      ].some((layer) => {
        return prefix === `${sourceRoot}/${layer}/`;
      });

      if (!architectural) {
        return [];
      }

      const entries = modules.flatMap((module) => {
        if (!module.path.startsWith(prefix)) {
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
