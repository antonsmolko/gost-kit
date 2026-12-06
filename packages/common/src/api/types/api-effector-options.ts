import type { Trigger } from '../../fc';
import type { ApiFailureHandler } from './api-failure-handler';

export type ApiEffectorOptions<TAction extends Trigger> = {
  onApiFailure?: ApiFailureHandler<TAction>;
};
