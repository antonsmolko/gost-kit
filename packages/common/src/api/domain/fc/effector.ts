import type { ApiClient } from '../../types/api-client';
import type { ApiMethod } from '../../types/api-method';
import type { ApiResult } from '../../types/api-result';
import type { ApiOperation } from '../../types/api-operation';
import type { ApiEffectorOptions } from '../../types/api-effector-options';
import { guard, throwError } from '../../../shared';
import type { ApiEffect, ApiEffectFields } from './effect';
import { define, type Trigger, type EffectorHandlers } from '../../../fc';
import { runResponsePipeline } from '../../lib/run-response-pipeline';

export const createApiEffector = <
  TPaths extends object,
  TAction extends Trigger,
>(
  api: ApiClient<TPaths>,
  { onApiFailure }: ApiEffectorOptions<TAction> = {},
): EffectorHandlers<TAction, ApiEffect<TPaths, TAction>> => {
  return define.effector<
    TAction,
    ApiEffectFields<ApiOperation, never, TAction>
  >({
    ApiEffect: async ({ effect, dispatch, signal }) => {
      const {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Omit the effect discriminator from native request options.
        type,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Lifetime belongs to the store.
        lifetime,
        operation,
        defaultError,
        onSuccess,
        onError,
        ...init
      } = effect;
      const { method, url } = operation;

      if (signal?.aborted) {
        return;
      }

      if (signal) {
        init.signal = init.signal
          ? AbortSignal.any([signal, init.signal])
          : signal;
      }

      // The effect union validates method/url/init together. Its dynamic dispatch
      // cannot retain one concrete endpoint's generics; erase only this adapter.
      const response = await (
        api.request as (
          method: ApiMethod,
          url: string,
          init: object,
        ) => Promise<ApiResult<unknown>>
      )(method, url, init);

      if (signal?.aborted) {
        return;
      }

      const result = await runResponsePipeline(response, operation);

      if (signal?.aborted) {
        return;
      }

      if (result.type === 'ok') {
        if (onSuccess) {
          // The public effect correlates this callback with the operation's
          // mapped data. Only the dynamic payload loses that correlation here.
          await dispatch(onSuccess(result.data as never));
        }

        return;
      }

      try {
        const failureAction = onApiFailure?.({
          operation,
          failure: result.error,
        });

        if (!guard.ulx(failureAction)) {
          await dispatch(failureAction);
        }
      } catch (error) {
        throwError({
          module: 'api/effector',
          stage: 'onApiFailure',
          message: 'API failure handler failed',
          cause: {
            error,
            failure: result.error,
          },
        });
      }

      if (signal?.aborted) {
        return;
      }

      if (!onError) {
        throw result.error;
      }

      const errors = result.error.errors.length
        ? result.error.errors
        : [defaultError];

      await dispatch(onError(errors, result.error));
    },
  });
};
