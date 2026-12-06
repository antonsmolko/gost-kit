import { expect, test } from 'vitest';
import { throwError } from './throw-error';

test('throws an Error with a module, stage and message', () => {
  expect(() => {
    return throwError({
      module: 'navigation',
      stage: 'document',
      message: 'URL is not allowed',
    });
  }).toThrow('[navigation] [document] URL is not allowed');
});

test('preserves the original cause', () => {
  const cause = new TypeError('Invalid URL');

  try {
    throwError({
      module: 'navigation',
      message: 'Failed',
      cause,
    });

    expect.unreachable('Expected an error');
  } catch (error) {
    expect(error).toMatchObject({
      message: '[navigation] Failed',
      cause,
    });

    expect((error as Error).cause).toBe(cause);
  }
});
