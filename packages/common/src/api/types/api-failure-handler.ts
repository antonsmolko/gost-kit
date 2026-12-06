import type { DispatchAction, Trigger } from '../../fc';
import type { Ulx } from '../../types';
import type { ApiFailureContext } from './api-failure-context';

/**
 * Return one dispatch action or undefined synchronously; async handlers are unsupported.
 * Treat the context as read-only. Returned actions must not start operations that
 * trigger this same failure policy recursively.
 */
export type ApiFailureHandler<TAction extends Trigger> = (
  context: ApiFailureContext,
) => Ulx<DispatchAction<TAction>>;
