import type { PathsWithMethod } from 'openapi-typescript-helpers';
import type { Nlx } from '../../../types';
import type { ApiMethod } from '../../types/api-method';
import type { ApiFailure } from '../../types/api-failure';
import type { ApiOperation } from '../../types/api-operation';
import type { ApiOperationData } from '../../types/api-operation-data';
import type { ApiOperationOptions } from '../../types/api-operation-options';
import type { ApiOperationSchema } from '../../types/api-operation-schema';
import type { DispatchAction, Lifetime, Trigger } from '../../../fc';
import type { AppError } from '../../../app-error';
import type { DispatchObject } from '../../../fc/types/dispatch-object';

export type ApiEffectFields<
  TOperation extends ApiOperation,
  TData,
  TAction extends Trigger,
> = {
  type: 'ApiEffect';
  signal?: Nlx<AbortSignal>;
  lifetime?: Lifetime;
  operation: TOperation;
  defaultError: AppError;
  onSuccess?: (data: TData) => DispatchAction<TAction>;
  onError?: (
    errors: AppError[],
    failure: ApiFailure,
  ) => DispatchAction<TAction>;
};

type SchemaOperation<
  TPaths extends object,
  TMethod extends ApiMethod,
  TPath extends string,
> = ApiOperation &
  ApiOperationSchema<TPaths> & {
    readonly method: TMethod;
    readonly url: TPath;
  };

export type ApiEffect<TPaths extends object, TAction extends Trigger> = {
  [TMethod in ApiMethod]: {
    [TPath in PathsWithMethod<TPaths, TMethod> & string]: ApiOperationOptions<
      SchemaOperation<TPaths, TMethod, TPath>
    > &
      ApiEffectFields<SchemaOperation<TPaths, TMethod, TPath>, never, TAction>;
  }[PathsWithMethod<TPaths, TMethod> & string];
}[ApiMethod];

type ApiEffectOptions<
  TOperation extends ApiOperation,
  TSuccessDispatch extends DispatchObject,
  TErrorDispatch extends DispatchObject,
> = ApiOperationOptions<TOperation> & {
  lifetime?: Lifetime;
  type?: never;
  method?: never;
  url?: never;
  operation?: never;
  defaultError: AppError;
  onSuccess?: (data: ApiOperationData<TOperation>) => TSuccessDispatch;
  onError?: (errors: AppError[], failure: ApiFailure) => TErrorDispatch;
};

export const createApiEffect = <
  const TOperation extends ApiOperation,
  const TSuccessDispatch extends DispatchObject = never,
  const TErrorDispatch extends DispatchObject = never,
>(
  operation: TOperation,
  options: ApiEffectOptions<
    NoInfer<TOperation>,
    TSuccessDispatch,
    TErrorDispatch
  >,
) => {
  return {
    ...options,
    type: 'ApiEffect' as const,
    operation,
  };
};
