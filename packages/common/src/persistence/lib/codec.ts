import { guard } from '../../shared';
import type { CodecOptions } from '../types/codec-options';
import { fieldsChanged } from './fields-changed';
import { createProjection } from './create-projection';
import { readField } from './read-field';
import { replaceField } from './replace-field';
import { resolvePaths } from './resolve-paths';

export const createCodec = (
  initial: unknown,
  { fields, version = 1, validate }: CodecOptions,
) => {
  const paths = resolvePaths(fields);
  const project = createProjection(initial, paths, !!validate);

  if (!guard.number(version)) {
    throw new TypeError('Persistence version must be a finite number');
  }

  const select = (scope: unknown) => {
    const data = project(scope);

    if (validate && !guard.true(validate(data))) {
      throw new TypeError('Invalid persisted data');
    }

    return data;
  };

  const encode = (scope: unknown) => {
    const data = select(scope);

    return JSON.stringify({
      version,
      data,
    });
  };

  const restore = (raw: string, current: unknown) => {
    const entry: unknown = JSON.parse(raw);

    if (!guard.record(entry) || entry.version !== version) {
      return current;
    }

    const data = select(entry.data);

    return paths.reduce<unknown>((scope, path) => {
      return replaceField(scope, path, readField(data, path));
    }, current);
  };

  return {
    encode,
    restore,
    changed: (before: unknown, after: unknown) => {
      return fieldsChanged(before, after, paths);
    },
  };
};
