import type { createRetryManager } from '../lib/create-retry-manager';

export type RetryManager = ReturnType<typeof createRetryManager>;
