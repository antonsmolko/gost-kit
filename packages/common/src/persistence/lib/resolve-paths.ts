import { throwTypeError } from '../../shared';

const forbidden = new Set(['', '__proto__', 'constructor', 'prototype']);
const maxDepth = 8;

export const resolvePaths = (fields: readonly string[]) => {
  if (!fields.length) {
    throwTypeError({
      module: 'persistence',
      stage: 'configure',
      message: 'Select at least one persisted field',
    });
  }

  return [...new Set(fields)].map((field) => {
    const path = field.split('.');

    if (
      path.length > maxDepth ||
      path.some((key) => {
        return forbidden.has(key);
      })
    ) {
      throwTypeError({
        module: 'persistence',
        stage: 'configure',
        message: `Invalid persistence field: ${field}`,
      });
    }

    return path;
  });
};
