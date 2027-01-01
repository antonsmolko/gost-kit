import type { ApiOperation, RetryManager } from '@gost-kit/common';
import { createContext } from 'svelte';
import { createRetry } from './create-retry';

const [getRetryManager, provideRetry] = createContext<RetryManager>();

export { provideRetry };

export const useRetry = (operation: ApiOperation) => {
  return createRetry(getRetryManager(), operation);
};
