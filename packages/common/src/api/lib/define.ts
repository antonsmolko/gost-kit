import type { ApiConfig } from '../types/api-config';
import type { ApiOperationDefinition } from '../types/api-operation-definition';
import type { ApiOperationSchema } from '../types/api-operation-schema';

export const define = {
  config: <TPaths extends object>() => {
    return <const TConfig extends ApiConfig>(
      config: TConfig,
    ): TConfig & ApiOperationSchema<TPaths> => {
      return config;
    };
  },
  operation: <TPaths extends object>() => {
    return <const TOperation extends ApiOperationDefinition<TPaths>>(
      operation: TOperation,
    ): Readonly<TOperation> & ApiOperationSchema<TPaths> => {
      return operation;
    };
  },
};
