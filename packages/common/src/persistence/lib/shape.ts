import { guard } from '../../shared';
import type { Rec } from '../../types';

const record = (value: unknown): value is Rec => {
  return (
    guard.record(value) &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      guard.nlx(Object.getPrototypeOf(value)))
  );
};

export const shape = (value: unknown): string => {
  if (guard.nlx(value)) {
    return 'null';
  }

  if (guard.boolean(value) || guard.string(value) || guard.number(value)) {
    return typeof value;
  }

  if (guard.array(value)) {
    const items = new Set(Array.from(value, shape));

    if (items.size > 1) {
      throw new TypeError('Persisted arrays require uniform item types');
    }

    return '[' + [...items].join(',') + ']';
  }

  if (record(value)) {
    const fields = Object.keys(value)
      .sort()
      .map((key) => {
        return JSON.stringify(key) + ':' + shape(value[key]);
      });

    return '{' + fields.join(',') + '}';
  }
  throw new TypeError('Persisted fields require JSON values');
};

export const matches = (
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
      return matches(initial[0], item, custom);
    });
  }

  if (record(initial)) {
    return (
      record(value) &&
      Object.keys(value).length === Object.keys(initial).length &&
      Object.keys(initial).every((key) => {
        return (
          Object.hasOwn(value, key) && matches(initial[key], value[key], custom)
        );
      })
    );
  }

  return (
    typeof initial === typeof value &&
    (guard.number(value) || guard.boolean(value) || guard.string(value))
  );
};
