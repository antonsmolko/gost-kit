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

test('preserves the intended error when stack formatting fails', () => {
  const original = Error.prepareStackTrace;
  const cause = new Error('Original');
  let attempted = false;
  let thrown: unknown;

  try {
    Error.prepareStackTrace = () => {
      attempted = true;
      throw new Error('Stack formatting failed');
    };

    throwError({
      module: 'navigation',
      message: 'Failed',
      cause,
    });
  } catch (error) {
    thrown = error;
  } finally {
    Error.prepareStackTrace = original;
  }

  expect(attempted).toBe(true);

  expect(thrown).toBeInstanceOf(Error);

  expect(thrown).toMatchObject({
    message: '[navigation] Failed',
    cause,
  });
});
