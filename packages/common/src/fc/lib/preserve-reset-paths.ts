import { guard } from '../../shared';

export const preserveResetPaths = <TValue>(
  initial: TValue,
  current: unknown,
  paths: readonly PropertyKey[][],
): TValue => {
  if (!guard.record(initial) || !guard.record(current)) {
    return initial;
  }

  const defaults: Record<PropertyKey, unknown> = initial;
  const previous: Record<PropertyKey, unknown> = current;
  const branches = Map.groupBy(paths, ([key]) => {
    return key;
  });
  const preserved = new Map<PropertyKey, unknown>();

  branches.forEach((branch, key) => {
    if (!Object.hasOwn(initial, key) || !Object.hasOwn(current, key)) {
      return;
    }

    const whole = branch.some((path) => {
      return path.length === 1;
    });
    const value = whole
      ? previous[key]
      : preserveResetPaths(
          defaults[key],
          previous[key],
          branch.map((path) => {
            return path.slice(1);
          }),
        );

    if (!whole && Object.is(value, defaults[key])) {
      return;
    }

    preserved.set(key, value);
  });

  if (!preserved.size) {
    return initial;
  }

  return {
    ...initial,
    ...Object.fromEntries(preserved),
  };
};
