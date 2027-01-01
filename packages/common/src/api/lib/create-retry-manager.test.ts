import { afterEach, expect, test, vi } from 'vitest';
import { createRetryManager } from './create-retry-manager';

const operation = {
  method: 'post',
  url: '/email',
} as const;

afterEach(() => {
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
