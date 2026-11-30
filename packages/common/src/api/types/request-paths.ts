import type { RequiredKeysOf } from 'openapi-typescript-helpers';
import type { ApiMethod } from './api-method';

type StaticHeaders<THeaders> = [THeaders] extends [Record<string, unknown>]
  ? {
      [
        TKey in RequiredKeysOf<THeaders> &
          string as string extends keyof THeaders
          ? never
          : THeaders[TKey] extends string | number | boolean
            ? Lowercase<TKey>
            : never
      ]: THeaders[TKey];
    }
  : Record<never, never>;

type ClientHeaders<TOptions> = [TOptions] extends [{ headers: infer THeaders }]
  ? StaticHeaders<THeaders>
  : Record<never, never>;

type ProvidedHeaders<TOptions, TMethod> = [TOptions] extends [{ browser: true }]
  ? Omit<ClientHeaders<TOptions>, 'origin'> &
      (TMethod extends Exclude<ApiMethod, 'get' | 'head'>
        ? { origin: string }
        : Record<never, never>)
  : ClientHeaders<TOptions>;

type SuppliedHeaderKeys<THeader, TProvided> = {
  [TKey in keyof THeader]: Lowercase<TKey & string> extends infer TName extends
    keyof TProvided
    ? [TProvided[TName]] extends [THeader[TKey]]
      ? TKey
      : never
    : never;
}[keyof THeader];

type RelaxHeaderFields<THeader, TProvided> = Omit<
  THeader,
  SuppliedHeaderKeys<THeader, TProvided>
> &
  Partial<Pick<THeader, SuppliedHeaderKeys<THeader, TProvided>>>;

type RelaxHeaderParameter<TParameters, THeader> = Omit<TParameters, 'header'> &
  (RequiredKeysOf<THeader> extends never
    ? { header?: THeader }
    : { header: THeader });

type RelaxOperation<TEndpoint, TProvided> = TEndpoint extends {
  parameters: infer TParameters;
}
  ? TParameters extends { header: infer THeader extends object }
    ? [keyof TProvided] extends [never]
      ? TEndpoint
      : Omit<TEndpoint, 'parameters'> & {
          parameters: RelaxHeaderParameter<
            TParameters,
            RelaxHeaderFields<THeader, TProvided>
          >;
        }
    : TEndpoint
  : TEndpoint;

/** Preserve the generated schema except for headers provided by the selected client. */
export type RequestPaths<TPaths extends object, TOptions> = {
  [TPath in keyof TPaths]: {
    [TMethod in keyof TPaths[TPath]]: TMethod extends ApiMethod
      ? RelaxOperation<
          TPaths[TPath][TMethod],
          ProvidedHeaders<TOptions, TMethod>
        >
      : TPaths[TPath][TMethod];
  };
};
