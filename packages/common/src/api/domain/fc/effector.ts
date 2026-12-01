import type { ApiClient } from '../../types/api-client';
import type { ApiMethod } from '../../types/api-method';
import type { ApiResult } from '../../types/api-result';
import type { ApiOperation } from '../../types/api-operation';
import type { ApiEffect } from './effect';
import type { DispatchAction } from '../../../fc/types/dispatch-action';
import type { EffectorHandlers } from '../../../fc/types/effector-handlers';
import type { Trigger } from '../../../fc/types/trigger';
import type { ApiOperationSchema } from '../../types/api-operation-schema';
import { runResponsePipeline } from '../../lib/run-response-pipeline';
import { define } from '../../../fc/lib/define';

export const createApiEffector = <
  TPaths extends object,
  TAction extends Trigger,
  TOperation extends ApiOperation & ApiOperationSchema<TPaths> = never,
>(
  api: ApiClient<TPaths>,
): EffectorHandlers<TAction, ApiEffect<TOperation, TAction, TAction>> => {
  return define.effector<TAction, ApiEffect>({
    ApiEffect: async ({ effect, dispatch }) => {
      const {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Omit the effect discriminator from native request options.
        type,
        operation,
        defaultError,
        onSuccess,
        onError,
        method,
        url,
        ...init
      } = effect;

      // The effect union validates method/url/init together. Its dynamic dispatch
      // cannot retain one concrete endpoint's generics; erase only this adapter.
      const response = await (
        api.request as (
          method: ApiMethod,
          url: string,
          init: object,
        ) => Promise<ApiResult<unknown>>
      )(method, url, init);
      const result = await runResponsePipeline(response, operation);

      if (result.type === 'ok') {
        if (onSuccess) {
          // The public effect correlates this callback with the operation's
          // mapped data. Only the dynamic payload loses that correlation here.
          await dispatch(
            onSuccess(result.data as never) as DispatchAction<TAction>,
          );
        }

        return;
      }

      if (!onError) {
        throw result.error;
      }

      const errors = result.error.errors.length
        ? result.error.errors
        : [defaultError];

      await dispatch(onError(errors, result.error) as DispatchAction<TAction>);
    },
  });
};
