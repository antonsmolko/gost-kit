import { guard, throwTypeError } from '../../shared';
import type { CodecOptions } from '../types/codec-options';
import { fieldsChanged } from './fields-changed';
import { createProjection } from './create-projection';
import { encode } from './encode';
import { restore } from './restore';
import { select } from './select';
import { resolvePaths } from './resolve-paths';

export const createCodec = (
  initial: unknown,
  { fields, version = 1, validate }: CodecOptions,
) => {
  const paths = resolvePaths(fields);
  const project = createProjection(initial, paths);

  if (!guard.number(version)) {
    throwTypeError({
      module: 'persistence',
      stage: 'configure',
      message: 'Persistence version must be a finite number',
    });
  }

  const selectFields = (scope: unknown) => {
    return select({
      scope,
      project,
      validate,
    });
  };

  return {
    encode: (scope: unknown) => {
      return encode({
        scope,
        version,
        select: selectFields,
      });
    },
    restore: (raw: string, current: unknown) => {
      return restore({
        raw,
        current,
        version,
        paths,
        select: selectFields,
      });
    },
    changed: (before: unknown, after: unknown) => {
      return fieldsChanged(before, after, paths);
    },
  };
};
