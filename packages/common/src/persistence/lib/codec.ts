import { guard } from '../../shared';
import type { Rec } from '../../types';
import type { CodecOptions } from '../types/codec-options';
import { fieldsChanged } from './fields-changed';
import { matchesShape } from './matches-shape';
import { projectFields } from './project-fields';
import { readField } from './read-field';
import { replaceField } from './replace-field';
import { resolvePaths } from './resolve-paths';

export const createCodec = (
  initial: unknown,
  { fields, version = 1, validate }: CodecOptions,
) => {
  const paths = resolvePaths(initial, fields);
  const defaults = projectFields(initial, paths);

  if (!guard.number(version)) {
    throw new TypeError('Persistence version must be a finite number');
  }

  if (!matchesShape(defaults, defaults, false)) {
    throw new TypeError(
      'Persisted defaults require JSON values and uniform arrays',
    );
  }

  const check = (data: Rec) => {
    if (
      !matchesShape(defaults, data, !!validate) ||
      (validate && !guard.true(validate(data)))
    ) {
      throw new TypeError('Invalid persisted data');
    }
  };

  const encode = (scope: unknown) => {
    const data = projectFields(scope, paths);

    check(data);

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

    const data = projectFields(entry.data, paths);

    check(data);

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
