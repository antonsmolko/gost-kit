import type { AnyFn } from '../../types';
import type { ApiOperation } from './api-operation';
import type { apiOperationSchema } from './api-operation-schema';
import type { ApiResponse } from './api-response';

type MapperData<TMapper> =
  TMapper extends AnyFn<never[], infer TData> ? TData : never;

type OperationDto<TOperation extends ApiOperation> =
  NonNullable<TOperation[typeof apiOperationSchema]> extends (
    paths: infer TPaths extends object,
  ) => object
    ? TOperation extends { url: keyof TPaths }
      ? ApiResponse<TPaths, TOperation>
      : unknown
    : unknown;

export type ApiOperationData<TOperation extends ApiOperation> =
  TOperation extends { response: { mapResponse: AnyFn<never[], infer TData> } }
    ? Awaited<TData>
    : Awaited<
        | OperationDto<TOperation>
        | MapperData<NonNullable<TOperation['response']>['mapResponse']>
      >;
