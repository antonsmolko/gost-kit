import { guard } from '../../shared';

export const readField = (value: unknown, path: readonly string[]): unknown => {
  return path.reduce<unknown>((current, key) => {
    if (!guard.record(current) || !Object.hasOwn(current, key)) {
      throw new TypeError('Missing persisted field');
    }

    return current[key];
  }, value);
};
