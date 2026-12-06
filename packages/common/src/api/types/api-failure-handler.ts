import type { DispatchAction, Trigger } from '../../fc';
import type { Ulx } from '../../types';
import type { ApiFailureContext } from './api-failure-context';

export type ApiFailureHandler<TAction extends Trigger> = (
  context: ApiFailureContext,
) => Ulx<DispatchAction<TAction>>;
