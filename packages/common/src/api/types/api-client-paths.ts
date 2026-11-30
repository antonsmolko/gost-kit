export declare const apiClientSchema: unique symbol;

/** The client's schema, with client-provided headers optional in request inputs. */
export type ApiClientPaths<TClient> = TClient extends {
  readonly [apiClientSchema]?: (paths: infer TPaths extends object) => object;
}
  ? TPaths
  : never;
