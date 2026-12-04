/** Type-only association with the schema that defines an operation. */
export declare const apiOperationSchema: unique symbol;

export type ApiOperationSchema<TPaths extends object> = {
  // Using TPaths as both input and output makes the schema invariant.
  readonly [apiOperationSchema]?: (paths: TPaths) => TPaths;
};
