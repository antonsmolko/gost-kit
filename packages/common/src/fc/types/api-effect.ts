import type {
  ApiFailure,
  ApiOperation,
  ApiOperationData,
  ApiOperationOptions,
} from '../../api';
import type { AppError } from '../../app-error';
import type { ApiEffectFields } from './api-effect-fields';
import type { DispatchObject } from './dispatch-object';
import type { Trigger } from './trigger';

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
