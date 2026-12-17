import { guard } from '../../shared';
import type { Rec } from '../../types';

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
