import type { MaybeOptionalInit } from 'openapi-fetch';
import type { ApiMethod } from './api-method';

export type EndpointInit<
  TPaths extends object,
  TPath extends keyof TPaths,
  TMethod extends ApiMethod,
> = MaybeOptionalInit<TPaths[TPath], TMethod & keyof TPaths[TPath]>;
