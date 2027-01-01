import type { RetryManager } from './retry-manager';
import type { Trigger } from '../../fc';
import type { ApiFailureHandler } from './api-failure-handler';

export type ApiEffectorOptions<TAction extends Trigger> = {
  retry?: RetryManager;
  onApiFailure?: ApiFailureHandler<TAction>;
};
