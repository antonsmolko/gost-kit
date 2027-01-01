import type { ApiClient } from '../../types/api-client';
import type { ApiMethod } from '../../types/api-method';
import type { ApiResult } from '../../types/api-result';
import type { ApiOperation } from '../../types/api-operation';
import type { ApiEffectorOptions } from '../../types/api-effector-options';
import { guard, throwError } from '../../../shared';
import type { ApiEffect, ApiEffectFields } from './effect';
import {
  define,
  effectPipeline,
  type Trigger,
  type EffectorHandlers,
} from '../../../fc';
import { runResponsePipeline } from '../../lib/run-response-pipeline';

export const createApiEffector = <
  TPaths extends object,
  TAction extends Trigger,
>(
  api: ApiClient<TPaths>,
  { onApiFailure, retry }: ApiEffectorOptions<TAction> = {},
): EffectorHandlers<TAction, ApiEffect<TPaths, TAction>> => {
  return define.effector<
    TAction,
    ApiEffectFields<ApiOperation, never, TAction>
  >({
    ApiEffect: async ({ effect, dispatch, signal }) => {
      const {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Omit the effect discriminator from native request options.
        type,
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- The store controls lifetime.
        lifetime,
        operation,
        defaultError,
        onSuccess,
        onError,
        ...init
      } = effect;
      const { method, url } = operation;

      const request = () => {
        // The dynamic adapter erases the endpoint generics checked by ApiEffect.
        return (
          api.request as (
            method: ApiMethod,
            url: string,
            init: object,
          ) => Promise<ApiResult<unknown>>
        )(method, url, {
          ...init,
          signal,
        });
      };

      const prepareResponse = (response: ApiResult<unknown>) => {
        return runResponsePipeline(response, operation);
      };

      const handleApiFailure = async (result: ApiResult<unknown>) => {
        if (result.type === 'ok') {
          return result;
        }

        const { retryAt } = result.error;

        if (!guard.ulx(retryAt)) {
          retry?.record(operation, retryAt);
        }

        if (!onApiFailure) {
          return result;
        }

        try {
          const failureAction = onApiFailure({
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

        return result;
      };

      const handleResult = async (result: ApiResult<unknown>) => {
        if (result.type === 'ok') {
          if (onSuccess) {
            // The public effect correlates this callback with the operation's
            // mapped data. Only the dynamic payload loses that correlation here.
            await dispatch(onSuccess(result.data as never));
          }

          return;
        }

        if (!onError) {
          throw result.error;
        }

        const errors = result.error.errors.length
          ? result.error.errors
          : [defaultError];

        await dispatch(onError(errors, result.error));
      };

      await effectPipeline(signal)
        .step(request)
        .step(prepareResponse)
        .step(handleApiFailure)
        .step(handleResult)
        .run();
    },
  });
};
