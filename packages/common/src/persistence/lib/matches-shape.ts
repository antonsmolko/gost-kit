import { guard } from '../../shared';

export const matchesShape = (
  initial: unknown,
  value: unknown,
  custom: boolean,
): boolean => {
  if (guard.nlx(initial)) {
    return custom || guard.nlx(value);
  }

  if (guard.array(initial)) {
    if (!guard.array(value)) {
      return false;
    }

    if (!initial.length) {
      return custom || !value.length;
    }

    return value.every((item) => {
      return matchesShape(initial[0], item, custom);
    });
  }

  if (guard.recordPlain(initial)) {
    return (
      guard.recordPlain(value) &&
      Object.keys(value).length === Object.keys(initial).length &&
      Object.keys(initial).every((key) => {
        return (
          Object.hasOwn(value, key) &&
          matchesShape(initial[key], value[key], custom)
        );
      })
    );
  }

  return (
    typeof initial === typeof value &&
    (guard.number(value) || guard.boolean(value) || guard.string(value))
  );
};
