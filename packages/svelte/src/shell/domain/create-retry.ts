import type { ApiOperation, RetryManager } from '@gost-kit/common';
import { createSubscriber } from 'svelte/reactivity';

export const createRetry = (manager: RetryManager, operation: ApiOperation) => {
  const subscribe = createSubscriber((update) => {
    return manager.subscribe(operation, update);
  });

  return {
    get remaining() {
      subscribe();

      return manager.remaining(operation);
    },
    get active() {
      subscribe();

      return manager.remaining(operation) > 0;
    },
  };
};
