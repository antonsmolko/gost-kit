import { afterEach, expect, test, vi } from 'vitest';
import { createRetryManager } from './create-retry-manager';

const operation = {
  method: 'post',
  url: '/email',
} as const;

afterEach(() => {
  vi.restoreAllMocks();

  vi.useRealTimers();
});

test('one clock serves visible operations and stops when the last form leaves', () => {
  vi.useFakeTimers();

  const manager = createRetryManager();
  const other = { ...operation };
  const update = vi.fn();
  const unsubscribe = manager.subscribe(operation, update);
  const leave = manager.subscribe(other, vi.fn());

  expect(vi.getTimerCount()).toBe(0);

  manager.record(operation, Date.now() + 60000);

  expect(update).toHaveBeenCalledTimes(1);

  expect(manager.remaining(other)).toBe(0);

  expect(createRetryManager().remaining(operation)).toBe(0);

  manager.record(other, Date.now() + 10000);

  expect(vi.getTimerCount()).toBe(1);

  vi.advanceTimersByTime(1000);

  expect(manager.remaining(operation)).toBe(59);

  expect(manager.remaining(other)).toBe(9);

  leave();

  unsubscribe();

  expect(vi.getTimerCount()).toBe(0);

  vi.advanceTimersByTime(58000);

  const close = manager.subscribe(operation, update);

  expect(manager.remaining(operation)).toBe(1);

  vi.advanceTimersByTime(1000);

  expect(manager.remaining(operation)).toBe(0);

  expect(vi.getTimerCount()).toBe(0);

  close();
});

test('concurrent 429s cannot shorten a deadline and unobserved work starts no timer', () => {
  vi.useFakeTimers();

  const manager = createRetryManager();

  manager.record(operation, Date.now() + 60000);

  manager.record(operation, Date.now() + 10000);

  manager.record(operation, Infinity);

  expect(manager.remaining(operation)).toBe(60);

  expect(vi.getTimerCount()).toBe(0);

  vi.advanceTimersByTime(60000);

  expect(manager.remaining(operation)).toBe(0);
});

test('a throwing subscriber cannot interrupt other countdowns or their expiry', () => {
  vi.useFakeTimers();

  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const manager = createRetryManager();
  const other = { ...operation };
  const values: number[] = [];
  const independent: number[] = [];

  manager.subscribe(operation, () => {
    throw new Error('Subscriber failed');
  });

  manager.subscribe(operation, () => {
    values.push(manager.remaining(operation));
  });

  manager.subscribe(other, () => {
    independent.push(manager.remaining(other));
  });

  manager.record(other, Date.now() + 2000);

  manager.record(operation, Date.now() + 1000);

  vi.advanceTimersByTime(2000);

  expect(values).toEqual([1, 0]);

  expect(independent).toEqual([2, 1, 0]);

  expect(log).toHaveBeenCalledTimes(2);

  expect(vi.getTimerCount()).toBe(0);
});

test('recording a new deadline on expiry keeps the new timer running', () => {
  vi.useFakeTimers();

  const manager = createRetryManager();
  const values: number[] = [];

  manager.subscribe(operation, () => {
    const seconds = manager.remaining(operation);

    values.push(seconds);

    if (seconds === 0 && values.length === 2) {
      manager.record(operation, Date.now() + 60000);
    }
  });

  manager.record(operation, Date.now() + 1000);

  vi.advanceTimersByTime(1000);

  expect(values).toEqual([1, 0, 60]);

  expect(vi.getTimerCount()).toBe(1);

  vi.advanceTimersByTime(60000);

  expect(values.at(-1)).toBe(0);

  expect(vi.getTimerCount()).toBe(0);
});

test('the last subscriber can leave synchronously during notification', () => {
  vi.useFakeTimers();

  const manager = createRetryManager();
  const leave = manager.subscribe(operation, () => {
    leave();
  });

  manager.record(operation, Date.now() + 60000);

  expect(vi.getTimerCount()).toBe(0);
});
