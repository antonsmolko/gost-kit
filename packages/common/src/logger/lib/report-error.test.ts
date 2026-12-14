import { afterEach, expect, test, vi } from 'vitest';
import { reportError } from '../..';

afterEach(() => {
  vi.restoreAllMocks();
});

test.each([
  {
    params: {
      module: 'routing',
      message: 'Redirect failed',
    },
    message: '[routing] Redirect failed',
  },
  {
    params: {
      module: 'store',
      stage: 'effect',
      message: 'Execution failed',
    },
    message: '[store] [effect] Execution failed',
  },
  {
    params: {
      module: 'routing',
      message: 'Redirect failed',
      metadata: {
        status: 403,
        retry: false,
        route: 'login',
      },
    },
    message: '[routing] Redirect failed',
    details: {
      status: 403,
      retry: false,
      route: 'login',
    },
  },
])(
  'writes one formatted entry for $message',
  ({ params, message, ...expected }) => {
    const output = vi.spyOn(console, 'error').mockImplementation(() => {});

    reportError(params);

    expect(output).toHaveBeenCalledTimes(1);

    expect(output.mock.calls[0].slice(2)).toEqual(
      'details' in expected ? [message, expected.details] : [message],
    );
  },
);

test('keeps the operation separate from the cause without leaking raw diagnostics or mutating inputs', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const cause = new TypeError('[api] Authorization: Bearer SECRET', {
    cause: { cookie: 'SECRET' },
  });

  cause.name = 'SECRET';

  const metadata = Object.freeze({
    status: 403,
    cause: 'caller category',
  });
  const params = Object.freeze({
    module: 'routing',
    stage: 'redirect',
    message: 'Redirect failed',
    cause,
    metadata,
  });

  reportError(params);

  expect(output).toHaveBeenCalledTimes(1);

  expect(output.mock.calls[0].slice(2)).toEqual([
    '[routing] [redirect] Redirect failed',
    {
      status: 403,
      cause: 'TypeError',
    },
  ]);

  expect(JSON.stringify(output.mock.calls)).not.toContain('SECRET');

  expect(metadata).toEqual({
    status: 403,
    cause: 'caller category',
  });

  expect(params.cause).toBe(cause);

  expect(cause.name).toBe('SECRET');

  expect(cause.message).toBe('[api] Authorization: Bearer SECRET');

  expect(cause.cause).toEqual({ cookie: 'SECRET' });
});

test.each([
  {
    cause: new URIError('SECRET'),
    category: 'URIError',
  },
  {
    cause: new Error('SECRET'),
    category: 'Error',
  },
  {
    cause: {
      name: 'SECRET',
      message: 'SECRET',
      password: 'SECRET',
    },
    category: 'unknown',
  },
  {
    cause: 'SECRET',
    category: 'unknown',
  },
  {
    cause: null,
    category: 'unknown',
  },
])(
  'reports only a category for a supplied cause: $category',
  ({ cause, category }) => {
    const output = vi.spyOn(console, 'error').mockImplementation(() => {});

    reportError({
      module: 'test',
      message: 'Operation failed',
      cause,
    });

    expect(output).toHaveBeenCalledTimes(1);

    expect(output.mock.calls[0].slice(2)).toEqual([
      '[test] Operation failed',
      { cause: category },
    ]);

    expect(JSON.stringify(output.mock.calls)).not.toContain('SECRET');
  },
);
