import type { ApiFailure } from '../../types/api-failure';
import type { ApiOperation } from '../../types/api-operation';
import type { ApiOperationData } from '../../types/api-operation-data';
import type { ApiOperationOptions } from '../../types/api-operation-options';
import type { SingleApiOperation } from '../../types/single-api-operation';
import type { ApiOperationSchema } from '../../types/api-operation-schema';
import type { DispatchAction } from '../../../fc/types/dispatch-action';
import type { Trigger } from '../../../fc/types/trigger';
import type { AppError } from '../../../app-error';
import type { DispatchObject } from '../../../fc/types/dispatch-object';

type ApiEffectFields<
  TOperation extends ApiOperation,
  TData,
  TSuccessAction extends Trigger,
  TErrorAction extends Trigger,
> = {
  type: 'ApiEffect';
  operation: TOperation;
  method: TOperation['method'];
  url: TOperation['url'];
  defaultError: AppError;
  onSuccess?: (data: TData) => DispatchAction<TSuccessAction>;
  onError?: (
    errors: AppError[],
    failure: ApiFailure,
  ) => DispatchAction<TErrorAction>;
};

/** An API effect always references its schema-typed operation. */
export type ApiEffect<
  TOperation extends ApiOperation = never,
  TSuccessAction extends Trigger = never,
  TErrorAction extends Trigger = never,
> = [TOperation] extends [never]
  ? Omit<
      ApiEffectFields<ApiOperation, never, never, never>,
      'onSuccess' | 'onError'
    > & {
      onSuccess?: (data: never) => DispatchObject;
      onError?: (errors: AppError[], failure: ApiFailure) => DispatchObject;
    }
  : TOperation extends ApiOperation
    ? ApiOperationOptions<TOperation> &
        ApiEffectFields<
          TOperation,
          ApiOperationData<TOperation>,
          TSuccessAction,
          TErrorAction
        >
    : never;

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
