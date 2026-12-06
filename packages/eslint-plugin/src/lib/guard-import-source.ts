import { dirname, relative, sep } from 'node:path';
import type { PreferGuardOptions } from '../types/prefer-guard-options';
import { commonImportSource } from './common-import';

export const guardImportSource = (
  filename: string,
  options: PreferGuardOptions,
): string => {
  if (options.implementation) {
    const owner = relative(dirname(options.implementation), filename);

    if (
      owner !== '..' &&
      !owner.startsWith(`..${sep}`) &&
      !owner.startsWith(sep)
    ) {
      const target = relative(dirname(filename), options.implementation)
        .split(sep)
        .join('/')
        .replace(/\.[cm]?[jt]s$/u, '');

      return target.startsWith('.') ? target : `./${target}`;
    }
  }

  return (
    options.source ?? commonImportSource(filename, options.commonRoot, 'guard')
  );
};
