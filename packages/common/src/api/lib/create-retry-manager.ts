import { guard } from '../../shared';
import type { Noop, Ulx } from '../../types';
import type { ApiOperation } from '../types/api-operation';

// One manager per store. The operation definition itself is the key.
export const createRetryManager = () => {
  const deadlines = new WeakMap<ApiOperation, number>();
  const observers = new Set<(now: number) => number>();
  let timer: Ulx<ReturnType<typeof setTimeout>>;

  const delay = (operation: ApiOperation, now: number) => {
    const deadline = deadlines.get(operation);

    if (deadline && deadline > now) {
      return deadline - now;
    }

    deadlines.delete(operation);

    return 0;
  };

  const remaining = (operation: ApiOperation) => {
    return Math.ceil(delay(operation, Date.now()) / 1000);
  };

  // Wake once at the nearest second boundary. A background tab may skip ticks.
  const refresh = () => {
    const now = Date.now();
    let next = Infinity;

    observers.forEach((observe) => {
      const ms = observe(now);

      if (ms > 0) {
        next = Math.min(next, ms % 1000 || 1000);
      }
    });

    clearTimeout(timer);

    if (Number.isFinite(next)) {
      timer = setTimeout(refresh, next);
    }
  };

  const record = (operation: ApiOperation, retryAt: number) => {
    // A concurrent request may already have established a longer wait.
    if (
      !guard.positiveSafeInteger(retryAt) ||
      retryAt <= Math.max(Date.now(), deadlines.get(operation) ?? 0)
    ) {
      return;
    }

    deadlines.set(operation, retryAt);

    refresh();
  };

  const subscribe = (operation: ApiOperation, update: Noop) => {
    let seconds = remaining(operation);

    const observe = (now: number) => {
      const ms = delay(operation, now);
      const next = Math.ceil(ms / 1000);

      if (next !== seconds) {
        seconds = next;

        update();
      }

      return ms;
    };

    observers.add(observe);

    refresh();

    return () => {
      observers.delete(observe);

      refresh();
    };
  };

  return {
    record,
    remaining,
    subscribe,
  };
};
