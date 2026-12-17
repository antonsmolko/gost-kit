import { guard } from '../../shared';
import type { Rec } from '../../types';

export const readField = (value: unknown, path: readonly string[]): unknown => {
  return path.reduce<unknown>((current, key) => {
    if (!guard.record(current) || !Object.hasOwn(current, key)) {
      throw new TypeError('Missing persisted field');
    }

    return current[key];
  }, value);
};

export const replaceField = (
  target: unknown,
  [key, ...rest]: readonly string[],
  value: unknown,
): Rec => {
  const base = guard.record(target) ? target : {};
  const child = Object.hasOwn(base, key) ? base[key] : undefined;

  return {
    ...base,
    [key]: rest.length ? replaceField(child, rest, value) : value,
  };
};

export const project = (scope: unknown, paths: readonly string[][]) => {
  return paths.reduce<Rec>((data, path) => {
    return replaceField(data, path, readField(scope, path));
  }, {});
};
