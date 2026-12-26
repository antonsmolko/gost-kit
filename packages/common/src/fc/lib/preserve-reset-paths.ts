import { guard } from '../../shared';
import { isWholeBranch } from './is-whole-branch';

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

  // Group filters.city and filters.page so we rebuild filters only once.
  const branches = Map.groupBy(paths, ([key]) => {
    return key;
  });

  return [...branches].reduce<TValue>((acc, [key, branch]) => {
    if (!Object.hasOwn(initial, key) || !Object.hasOwn(current, key)) {
      return acc;
    }

    // Excluding "orders" keeps the current orders object, even if a child is
    // also listed. For "orders.filters.city" alone, recurse with "filters.city".
    const value = isWholeBranch(branch)
      ? previous[key]
      : preserveResetPaths(
          defaults[key],
          previous[key],
          branch.map((path) => {
            return path.slice(1);
          }),
        );

    // If filters already has the default reference or no child was restored,
    // the accumulator already holds that value. Avoid copying orders.
    if (Object.is(value, defaults[key])) {
      return acc;
    }

    return {
      ...acc,
      [key]: value,
    };
  }, initial);
};
