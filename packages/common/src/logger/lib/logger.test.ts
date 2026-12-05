import { afterEach, expect, test, vi } from 'vitest';
import { logger } from './logger';
import { format } from 'node:util';

afterEach(() => {
  return vi.restoreAllMocks();
});

test('logs a message without an extra payload argument', () => {
  const output = vi.spyOn(console, 'log').mockImplementation(() => {});

  logger().info('Loaded');
  expect(output).toHaveBeenCalledExactlyOnceWith(
    '📟 %c%s',
    'color:teal;font-weight:bold',
    'Loaded',
  );
});

test('passes the payload to the console without copying it', () => {
  const output = vi.spyOn(console, 'log').mockImplementation(() => {});
  const payload = { count: 1 };

  logger().info('Loaded', payload);
  expect(output.mock.calls[0][3]).toBe(payload);
});

test('uses the configured style', () => {
  const output = vi.spyOn(console, 'log').mockImplementation(() => {});

  logger({ style: 'color:red' }).info('Failed');
  expect(output).toHaveBeenCalledExactlyOnceWith(
    '📟 %c%s',
    'color:red',
    'Failed',
  );
});

test.each([
  'Loaded %s rows',
  'Styled %c object %o',
  'Progress 100%',
  'Progress 100%%',
])('keeps message placeholders literal: %s', (message) => {
  const output = vi.spyOn(console, 'log').mockImplementation(() => {});
  const payload = { count: 3 };

  logger().info(message, payload);

  const [pattern, style, title, data] = output.mock.calls[0];

  expect(format(pattern, style, title)).toBe(`📟 ${message}`);
  expect(title).toBe(message);
  expect(data).toBe(payload);
});

test('logs error messages through console.error with a default error style', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});

  logger().error('Navigation failed');
  expect(output).toHaveBeenCalledExactlyOnceWith(
    '📟 %c%s',
    'color:red;font-weight:bold',
    'Navigation failed',
  );
});

test('preserves the original Error and context objects', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const failure = new TypeError('Navigation failed');
  const context = {
    module: 'store',
    effect: 'NavigateEffect',
  };

  logger().error(failure, context);
  expect(output).toHaveBeenCalledExactlyOnceWith(failure, context);
  expect(output.mock.calls[0][0]).toBe(failure);
  expect(output.mock.calls[0][1]).toBe(context);
});

test('logs an Error without an extra undefined argument', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const failure = new Error('Failed');

  logger().error(failure);
  expect(output).toHaveBeenCalledExactlyOnceWith(failure);
});

test('uses the configured style and preserves literal placeholders in error messages', () => {
  const output = vi.spyOn(console, 'error').mockImplementation(() => {});
  const context = { count: 1 };
  const message = 'Failed %s %c %o';

  logger({ style: 'color:orange' }).error(message, context);

  const [pattern, style, title, data] = output.mock.calls[0];

  expect(format(pattern, style, title)).toBe(`📟 ${message}`);
  expect(style).toBe('color:orange');
  expect(data).toBe(context);
});
