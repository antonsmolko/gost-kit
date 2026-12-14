import { expect, test } from 'vitest';
import { causeCategory } from './cause-category';

test.each([
  {
    cause: new TypeError('SECRET'),
    expected: 'TypeError',
  },
  {
    cause: new URIError('SECRET'),
    expected: 'URIError',
  },
  {
    cause: new RangeError('SECRET'),
    expected: 'Error',
  },
  {
    cause: new Error('SECRET'),
    expected: 'Error',
  },
  {
    cause: {
      name: 'TypeError',
      message: 'SECRET',
    },
    expected: 'unknown',
  },
  {
    cause: 'SECRET',
    expected: 'unknown',
  },
  {
    cause: null,
    expected: 'unknown',
  },
  {
    cause: undefined,
    expected: 'unknown',
  },
])(
  'categorizes the cause without forwarding its contents: $expected',
  ({ cause, expected }) => {
    expect(causeCategory(cause)).toBe(expected);
  },
);

test('does not use a mutable error name to choose the category', () => {
  const cause = new TypeError('SECRET', { cause: { token: 'SECRET' } });

  cause.name = 'URIError';

  expect(causeCategory(cause)).toBe('TypeError');

  expect(cause.name).toBe('URIError');

  expect(cause.cause).toEqual({ token: 'SECRET' });
});
