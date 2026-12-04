import { expect, test } from 'vitest';
import { captureRequest } from './capture-request';

test('returns the original response as a success', async () => {
  const response = Response.json({ id: 1 });
  const result = await captureRequest(() => {
    return Promise.resolve(response);
  });

  expect(result).toEqual({
    type: 'ok',
    data: response,
  });

  if (result.type === 'ok') {
    expect(result.data).toBe(response);
  }
});

test('normalizes a rejected request as a network failure', async () => {
  const result = await captureRequest(() => {
    return Promise.reject(new Error('Connection lost'));
  });

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'network',
      errors: [],
    },
  });
});

test('normalizes a synchronous decoding error as a contract failure', async () => {
  const result = await captureRequest(() => {
    throw new SyntaxError('Invalid JSON');
  });

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'contract',
      errors: [],
    },
  });
});

test('uses the abort signal to classify a rejected request', async () => {
  const controller = new AbortController();

  controller.abort();

  const result = await captureRequest(() => {
    return Promise.reject(new Error('Transport stopped'));
  }, controller.signal);

  expect(result).toEqual({
    type: 'error',
    error: {
      kind: 'aborted',
      errors: [],
    },
  });
});
