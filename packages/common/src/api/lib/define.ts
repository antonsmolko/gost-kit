import type { ApiOperationDefinition } from '../types/api-operation-definition';
import type { ApiOperationSchema } from '../types/api-operation-schema';

export const define = {
  operation: <TPaths extends object>() => {
    return <const TOperation extends ApiOperationDefinition<TPaths>>(
      operation: TOperation,
    ): Readonly<TOperation> & ApiOperationSchema<TPaths> => {
      return operation;
    };
  },
};
