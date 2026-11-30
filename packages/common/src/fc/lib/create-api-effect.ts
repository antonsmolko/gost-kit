import type {
  ApiFailure,
  ApiOperation,
  ApiOperationData,
  ApiOperationOptions,
  SingleApiOperation,
} from '../../api';
import type { ApiOperationSchema } from '../../api/types/api-operation-schema';
import type { DispatchAction } from '../types/dispatch-action';
import type { Trigger } from '../types/trigger';
import type { AppError } from '../../app-error';
import type { DispatchObject } from '../types/dispatch-object';

const createApiEffectFactory = <
  TSchema extends object,
  TDispatch extends DispatchObject,
>() => {
  return <
    const TOperation extends ApiOperation & TSchema,
    const TSuccessDispatch extends TDispatch = never,
    const TErrorDispatch extends TDispatch = never,
  >(
    operation: TOperation,
    options: ApiOperationOptions<NoInfer<TOperation>> & {
      type?: never;
      method?: never;
      url?: never;
      operation?: never;
      defaultError: AppError;
      onSuccess?: (
        data: ApiOperationData<NoInfer<TOperation>>,
      ) => TSuccessDispatch;
      onError?: (errors: AppError[], failure: ApiFailure) => TErrorDispatch;
    },
    // Keep inference on the first argument: an unresolved operation union cannot
    // be paired with request options that satisfy only one possible endpoint.
    ..._operationCheck: [SingleApiOperation<TOperation>] extends [never]
      ? [unresolvedOperation: never]
      : []
  ) => {
    const { method, url }: Pick<TOperation, 'method' | 'url'> = operation;

    return {
      ...options,
      type: 'ApiEffect' as const,
      operation,
      method,
      url,
    };
  };
};

export const createApiEffect = createApiEffectFactory<object, DispatchObject>();

/** Bind the operation schema and valid callback actions once per application. */
export const createApiEffectFor = <
  TPaths extends object,
  TAction extends Trigger,
>() => {
  return createApiEffectFactory<
    ApiOperationSchema<TPaths>,
    DispatchAction<TAction>
  >();
};
