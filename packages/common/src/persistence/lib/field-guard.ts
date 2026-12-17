import { guard } from '../../shared';
import type { AnyFn } from '../../types';

export const fieldGuard = (
  initial: unknown,
  custom: boolean,
): AnyFn<[value: unknown], boolean> => {
  if (guard.boolean(initial)) {
    return guard.boolean;
  }

  if (guard.number(initial)) {
    return guard.number;
  }

  if (guard.string(initial)) {
    return guard.string;
  }

  if (guard.array(initial)) {
    return guard.array;
  }

  if (guard.nlx(initial)) {
    return custom
      ? (value) => {
          return (
            guard.nlx(value) ||
            guard.string(value) ||
            guard.number(value) ||
            guard.boolean(value) ||
            guard.array(value)
          );
        }
      : guard.nlx;
  }

  throw new TypeError('Select individual persisted fields');
};
