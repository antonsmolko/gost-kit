import { createRetryManager } from '@gost-kit/common';
import { flushSync, tick } from 'svelte';
import { expect, test, vi } from 'vitest';
import { observe } from './__tests__/observe.svelte';
import { createRetry } from './create-retry';

test('views react to their operation only and release the clock on unmount', async () => {
  vi.useFakeTimers();
  try {
    const manager = createRetryManager();
    const operation = {
      method: 'post',
      url: '/email',
    } as const;
    const view = createRetry(manager, operation);
    const read = vi.fn(() => {
      return view.active ? view.remaining : 0;
    });
    const first = observe(read, (seconds) => {
      return seconds;
    });
    const deadline = Date.now() + 60000;

    manager.record({ ...operation }, deadline);

    flushSync();

    expect(read).toHaveBeenCalledTimes(1);

    manager.record(operation, deadline);

    flushSync();

    vi.advanceTimersByTime(1000);

    flushSync();

    expect(first.values).toEqual([0, 60, 59]);

    first.stop();

    await tick();

    expect(vi.getTimerCount()).toBe(0);

    vi.advanceTimersByTime(58000);

    expect(view.remaining).toBe(1);

    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
