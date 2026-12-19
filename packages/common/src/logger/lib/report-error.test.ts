import { afterEach, expect, test, vi } from 'vitest';
import { guard, logger, reportError, throwError, throwTypeError } from '../..';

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

const captureFailure = (
  message: string,
  cause?: unknown,
  fail = throwError,
): Error => {
  try {
    return fail({
      module: 'resolver',
      message,
      cause,
    });
  } catch (error) {
    if (guard.error(error)) {
      return error;
    }

    throw error;
  }
};

test('shows both the operation and the original throwError chain by default', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const original = captureFailure('Invalid parameter "id"');
  const cause = captureFailure('Cannot build route', original);
  const metadata = { route: 'user' };

  reportError({
    module: 'routing',
    message: 'Redirect failed',
    cause,
    metadata,
  });

  expect(output).toHaveBeenCalledTimes(1);

  const [error, context] = output.mock.calls[0];

  expect(error).toBeInstanceOf(Error);

  expect(error.message).toBe('[routing] Redirect failed');

  expect(error.cause).toBe(cause);

  expect(error.cause.cause).toBe(original);

  expect(original.message).toBe('[resolver] Invalid parameter "id"');

  expect(original.stack).toContain('captureFailure');

  expect(context).toBe(metadata);
});

test.each([new Error('SECRET'), { token: 'SECRET' }, null])(
  'keeps a mixed chain out of the logger (case %#)',
  (external) => {
    const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const cause = captureFailure('Outer', captureFailure('Inner', external));

    reportError({
      module: 'test',
      message: 'Failed',
      cause,
    });

    expect(output).toHaveBeenCalledExactlyOnceWith('[test] Failed', {
      cause: 'Error',
    });
  },
);

test('rejects a replaced cause even when it points back to the same error', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const cause = captureFailure('Error');

  cause.cause = cause;

  reportError({
    module: 'test',
    message: 'Failed',
    cause,
  });

  expect(output).toHaveBeenCalledExactlyOnceWith('[test] Failed', {
    cause: 'Error',
  });
});

test('allows callers to suppress diagnostics from throwError', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});

  reportError({
    module: 'test',
    message: 'Failed',
    cause: captureFailure('SECRET'),
    preserveCause: false,
  });

  expect(output).toHaveBeenCalledExactlyOnceWith('[test] Failed', {
    cause: 'Error',
  });
});

test('does not expose extra fields or replaced messages on throwError instances', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const changed = captureFailure('Original');
  const extended = captureFailure('Original');

  changed.message = 'SECRET';

  Object.assign(extended, { request: { body: 'SECRET' } });

  reportError({
    module: 'test',
    message: 'Failed',
    cause: changed,
  });

  reportError({
    module: 'test',
    message: 'Failed',
    cause: extended,
  });

  expect(output.mock.calls).toEqual([
    ['[test] Failed', { cause: 'Error' }],
    ['[test] Failed', { cause: 'Error' }],
  ]);
});

test('keeps hidden fields, symbol keys and rewritten stacks out of automatic reports', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const hidden = captureFailure('Original');
  const symbol = captureFailure('Original');
  const rewritten = captureFailure('Original');

  Object.defineProperty(hidden, 'request', { value: 'SECRET' });

  Object.assign(symbol, { [Symbol('request')]: 'SECRET' });

  rewritten.stack = 'SECRET';

  [hidden, symbol, rewritten].forEach((cause) => {
    reportError({
      module: 'test',
      message: 'Failed',
      cause,
    });

    expect(output).toHaveBeenLastCalledWith('[test] Failed', {
      cause: 'Error',
    });
  });
});

test.each(['cause', 'message', 'stack'])(
  'does not execute a replacement %s getter',
  (key) => {
    const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const inner = captureFailure('Original');
    const cause = captureFailure('Outer', inner);
    const get = vi.fn(() => {
      throw new Error('getter invoked');
    });

    Object.defineProperty(inner, key, { get });

    reportError({
      module: 'test',
      message: 'Failed',
      cause,
    });

    expect(get).not.toHaveBeenCalled();

    expect(output).toHaveBeenCalledExactlyOnceWith('[test] Failed', {
      cause: 'Error',
    });
  },
);

test('preserves a TypeError and its original diagnostic cause', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const original = captureFailure('Invalid parameter');
  const cause = captureFailure('Invalid route', original, throwTypeError);

  expect(cause).toBeInstanceOf(TypeError);

  expect(cause.message).toBe('[resolver] Invalid route');

  expect(cause.stack).toContain('captureFailure');

  expect(cause.cause).toBe(original);

  reportError({
    module: 'test',
    message: 'Failed',
    cause,
  });

  expect(output.mock.calls[0][0]).toBeInstanceOf(Error);

  expect((output.mock.calls[0][0] as Error).cause).toBe(cause);
});

test('rejects a diagnostic whose prototype was changed to another supported type', () => {
  const output = vi.spyOn(logger, 'error').mockImplementation(() => {});
  const cause = captureFailure('Original');

  Object.setPrototypeOf(cause, TypeError.prototype);

  reportError({
    module: 'test',
    message: 'Failed',
    cause,
  });

  expect(output).toHaveBeenCalledExactlyOnceWith('[test] Failed', {
    cause: 'TypeError',
  });
});
