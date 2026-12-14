import { afterEach, expect, test, vi } from 'vitest';
import { guard, logger, reportError } from '../..';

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

test.each([undefined, { route: 'user' }])(
  'preserves a reviewed error chain with metadata %j',
  (metadata) => {
    const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const original = Object.freeze(new Error('Invalid parameter "id"'));
    const cause = Object.freeze(
      new TypeError('Invalid route', { cause: original }),
    );
    const stacks = [cause.stack, original.stack];

    reportError({
      module: 'routing',
      stage: 'redirect',
      message: 'Failed to redirect',
      cause,
      preserveCause: true,
      metadata,
    });

    expect(output).toHaveBeenCalledTimes(1);

    const [error, context] = output.mock.calls[0];

    expect(error).toBeInstanceOf(Error);

    expect(error).toMatchObject({
      message: '[routing] [redirect] Failed to redirect',
    });

    expect(error).toHaveProperty('stack', expect.any(String));

    expect(guard.error(error) && error.cause).toBe(cause);

    expect(cause.cause).toBe(original);

    expect([cause.stack, original.stack]).toEqual(stacks);

    expect(context).toBe(metadata);
  },
);

test('passes the native chain and caller metadata through to console.error', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const original = new Error('Invalid parameter');
  const cause = new TypeError('Invalid route', { cause: original });
  const metadata = Object.freeze({ cause: 'route validation' });

  reportError({
    module: 'routing',
    message: 'Redirect failed',
    cause,
    preserveCause: true,
    metadata,
  });

  expect(output).toHaveBeenCalledTimes(1);

  const [error, context] = output.mock.calls[0];

  expect(error).toBeInstanceOf(Error);

  expect(guard.error(error) && error.cause).toBe(cause);

  expect(cause.cause).toBe(original);

  expect(context).toBe(metadata);
});

test.each([false, 'true', 1])(
  'keeps the category for preserveCause=%j',
  (preserveCause) => {
    const output = vi.spyOn(logger, 'error').mockImplementation(() => {});

    // Reflect.apply exercises JavaScript callers without weakening the public type.
    Reflect.apply(reportError, undefined, [
      {
        module: 'auth',
        message: 'Failed',
        cause: new Error('SECRET'),
        metadata: { cause: 'caller category' },
        preserveCause,
      },
    ]);

    expect(output).toHaveBeenCalledExactlyOnceWith('[auth] Failed', {
      cause: 'Error',
    });
  },
);

test('keeps unreviewed exceptions out of the logger even with nested response details', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const cause = new Error('/login?token=SECRET', { cause: { body: 'SECRET' } });

  reportError({
    module: 'auth',
    message: 'Failed',
    cause,
  });

  expect(output).toHaveBeenCalledExactlyOnceWith('[auth] Failed', {
    cause: 'Error',
  });
});

test('preserves only Error instances even when requested', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});

  reportError({
    module: 'auth',
    message: 'Failed',
    cause: { body: 'SECRET' },
    preserveCause: true,
  });

  expect(output).toHaveBeenCalledExactlyOnceWith('[auth] Failed', {
    cause: 'unknown',
  });
});

test('reports the operation alone when there is no cause to preserve', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});

  reportError({
    module: 'auth',
    message: 'Failed',
    preserveCause: true,
  });

  expect(output).toHaveBeenCalledExactlyOnceWith('[auth] Failed', undefined);
});
