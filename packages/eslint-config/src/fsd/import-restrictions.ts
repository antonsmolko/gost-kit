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
  tsconfig = join(root, 'tsconfig.json'),
) => {
  const failures: ts.Diagnostic[] = [];
  const parseError = ts.readConfigFile(tsconfig, ts.sys.readFile).error;
  const parsed = parseError
    ? undefined
    : ts.getParsedCommandLineOfConfigFile(
        tsconfig,
        {},
        {
          ...ts.sys,
          onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
            failures.push(diagnostic);
          },
        },
      );

  // Alias declarations can be read before a new project has any source files.
  const errors = [
    ...(parseError ? [parseError] : []),
    ...failures,
    ...(parsed?.errors ?? []),
  ].filter((diagnostic) => {
    return diagnostic.code !== 18003;
  });

  if (!parsed || errors.length) {
    const reason = errors
      .map((diagnostic) => {
        return ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
      })
      .join('; ');

    throw new TypeError(
      `Invalid FSD tsconfig "${tsconfig}": ${reason || 'could not read configuration'}`,
    );
  }

  if (parsed.projectReferences?.length && !parsed.options.paths) {
    throw new TypeError(
      `FSD tsconfig "${tsconfig}" references other projects; select their source config with fsd.tsconfig.`,
    );
  }

  return Object.entries(parsed.options.paths ?? {}).flatMap(
    ([alias, paths]) => {
      const base =
        parsed.options.baseUrl ??
        (typeof parsed.options.pathsBasePath === 'string'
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
        if (!module.path.startsWith(prefix)) {
          return [];
        }

        const path = escape(module.path.slice(prefix.length)).replaceAll(
          '\\*',
          '[^/]+',
        );
        const allowed: string[] = [];

        if (isPublicFsdModule(module) || owned.includes(module.path)) {
          allowed.push(path);
        }

        if (module.role === 'features' && module.routing) {
          const routing = module.routing.replace(/\/index\.ts$/u, '');

          allowed.push(`${path}/${escape(routing)}`);
        }

        return allowed;
      });

      return entries.length
        ? [
            {
              regex: `^${escape(alias.slice(0, -1))}(?!(?:${entries.join('|')})$).+`,
              message: 'Import the slice through a declared public entry.',
            },
          ]
        : [];
    },
  );
};
