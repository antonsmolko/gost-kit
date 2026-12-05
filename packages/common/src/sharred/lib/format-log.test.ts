import { expect, test } from 'vitest';
import { formatLog } from './format-log';

test('formats module, stage and message', () => {
  expect(
    formatLog({
      module: 'auth',
      stage: 'login',
      message: 'Session restored',
    }),
  ).toBe('[auth] [login] Session restored');
});

test('omits the stage when it is not supplied', () => {
  expect(
    formatLog({
      module: 'auth',
      message: 'Ready',
    }),
  ).toBe('[auth] Ready');
});

test('omits an empty stage', () => {
  expect(
    formatLog({
      module: 'auth',
      stage: '',
      message: 'Ready',
    }),
  ).toBe('[auth] Ready');
});

test.each(['Failed %s %c %o', 'Progress 100%', 'Line one\nLine two', ''])(
  'preserves message text %j',
  (message) => {
    expect(
      formatLog({
        module: 'app/store',
        stage: 'effect',
        message,
      }),
    ).toBe(`[app/store] [effect] ${message}`);
  },
);

test('preserves the required module label even when the caller supplies an empty name', () => {
  expect(
    formatLog({
      module: '',
      stage: '',
      message: 'Ready',
    }),
  ).toBe('[] Ready');
});
