/** Type-only association with the schema that defines an operation. */
export declare const apiOperationSchema: unique symbol;

export type ApiOperationSchema<TPaths extends object> = {
  readonly [apiOperationSchema]?: (paths: TPaths) => TPaths;
};
