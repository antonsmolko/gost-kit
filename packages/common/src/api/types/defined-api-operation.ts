import type { AnyFn } from '../../types';
import type { ApiOperationDefinition } from './api-operation-definition';
import type { ApiOperationSchema } from './api-operation-schema';
import type { ApiResponse } from './api-response';
import type { ApiResponseValidator } from './api-response-validator';

type MapperData<TMapper> =
  TMapper extends AnyFn<never[], infer TData> ? TData : never;

export type DefinedApiOperation<
  TPaths extends object,
  TDefinition extends ApiOperationDefinition<TPaths>,
> =
  TDefinition extends ApiOperationDefinition<TPaths>
    ? {
        readonly method: TDefinition['method'];
        readonly url: TDefinition['url'];
        readonly mapResponse: (
          dto: ApiResponse<TPaths, TDefinition>,
        ) => TDefinition extends {
          response: { mapResponse: AnyFn<never[], infer TData> };
        }
          ? TData
          : TDefinition extends { mapResponse: AnyFn<never[], infer TData> }
            ? TData
            : | ApiResponse<TPaths, TDefinition>
              | MapperData<
                  | TDefinition['mapResponse']
                  | NonNullable<TDefinition['response']>['mapResponse']
                >;
      } & ApiOperationSchema<TPaths> &
        (TDefinition extends { response: { validate: ApiResponseValidator } }
          ? { readonly validateResponse: ApiResponseValidator }
          : {
              readonly validateResponse?: 'response' extends keyof TDefinition
                ? NonNullable<TDefinition['response']>['validate']
                : never;
            })
    : never;
