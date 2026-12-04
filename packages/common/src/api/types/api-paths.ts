import type { ApiConfig } from './api-config';
import type { ApiOperationSchema } from './api-operation-schema';

type EnvironmentHeaders<
  TConfig,
  TMethod extends PropertyKey,
> = TConfig extends { environmentHeaders: infer TEnvironment }
  ? TMethod extends keyof TEnvironment
    ? TEnvironment[TMethod] extends readonly string[]
      ? string extends TEnvironment[TMethod][number]
        ? never
        : Lowercase<TEnvironment[TMethod][number]>
      : never
    : never
  : never;

type ProvidedHeader<
  TConfig,
  TKey,
  TValue,
  TMethod extends PropertyKey,
> = string extends TKey
  ? never
  : TKey extends string
    ? Lowercase<TKey> extends EnvironmentHeaders<TConfig, TMethod>
      ? TKey
      : TConfig extends { headers: infer THeaders }
        ? {
            [TName in keyof THeaders]: TName extends string
              ? Lowercase<TName> extends Lowercase<TKey>
                ? THeaders[TName] extends TValue
                  ? TKey
                  : never
                : never
              : never;
          }[keyof THeaders]
        : never
    : never;

type RequestHeaders<THeaders, TConfig, TMethod extends PropertyKey> = {
  [
    TKey in keyof THeaders as ProvidedHeader<
      TConfig,
      TKey,
      THeaders[TKey],
      TMethod
    >
  ]: THeaders[TKey];
} extends infer TProvided
  ? Omit<THeaders, keyof TProvided> & Partial<TProvided>
  : never;

type OptionalHeader<TParams> = TParams extends { header: infer THeaders }
  ? string extends keyof THeaders
    ? TParams
    : Record<never, never> extends THeaders
      ? Omit<TParams, 'header'> & { header?: THeaders }
      : TParams
  : TParams;

type RequestOperation<
  TOperation,
  TConfig,
  TMethod extends PropertyKey,
> = TOperation extends { parameters: infer TParams }
  ? Omit<TOperation, 'parameters'> & {
      parameters: OptionalHeader<{
        [TKey in keyof TParams]: TKey extends 'header'
          ? RequestHeaders<TParams[TKey], TConfig, TMethod>
          : TParams[TKey];
      }>;
    }
  : TOperation;

/** Derive request inputs from the schema and the headers supplied by its configuration. */
export type ApiPaths<TConfig extends ApiConfig> =
  TConfig extends ApiOperationSchema<infer TPaths>
    ? {
        [TPath in keyof TPaths]: {
          [TMethod in keyof TPaths[TPath]]: RequestOperation<
            TPaths[TPath][TMethod],
            TConfig,
            TMethod
          >;
        };
      }
    : never;
