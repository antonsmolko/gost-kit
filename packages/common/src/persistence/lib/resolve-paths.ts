import { guard } from '../../shared';
import { readField } from './read-field';

export const resolvePaths = (initial: unknown, fields: readonly string[]) => {
  const paths = [...new Set(fields)].map((field) => {
    return field.split('.');
  });
  const forbidden = new Set(['', '__proto__', 'constructor', 'prototype']);

  if (
    !paths.length ||
    paths.some((path) => {
      return (
        path.length > 8 ||
        path.some((key) => {
          return forbidden.has(key);
        })
      );
    })
  ) {
    throw new TypeError('Invalid persistence fields');
  }

  paths.forEach((path) => {
    const field = readField(initial, path);

    if (guard.record(field) && !guard.array(field)) {
      throw new TypeError('Select individual persisted fields');
    }
  });

  return paths;
};
