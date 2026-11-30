import createClient, { type MaybeOptionalInit } from 'openapi-fetch';
import type { PathsWithMethod } from 'openapi-typescript-helpers';
import { report } from '../../sharred';
import { captureRequest } from './capture-request';
import { prepareResult } from './prepare-result';
import type { ApiClientOptions } from '../types/api-client-options';
import type { apiClientSchema } from '../types/api-client-paths';
import type { RequestPaths } from '../types/request-paths';
import type { ApiInit } from '../types/api-init';
import type { ApiMethod } from '../types/api-method';
import type { ApiResponse } from '../types/api-response';
import type { TransportResponse } from '../types/transport-response';

type EndpointInit<
  TPaths extends object,
  TPath extends keyof TPaths,
  TMethod extends ApiMethod,
> = MaybeOptionalInit<TPaths[TPath], TMethod & keyof TPaths[TPath]>;

const buildApiClient = <TPaths extends object>({
  mapErrors,
  onFailure,
  ...options
}: ApiClientOptions) => {
  const client = createClient<TPaths>(options);

  const api = {
    request: async <
      TMethod extends ApiMethod,
      TPath extends PathsWithMethod<TPaths, TMethod> & string,
      TInit extends EndpointInit<TPaths, NoInfer<TPath>, NoInfer<TMethod>> =
        EndpointInit<TPaths, NoInfer<TPath>, NoInfer<TMethod>>,
    >(
      method: TMethod,
      url: TPath,
      ...init: ApiInit<TInit>
    ) => {
      const [requestOptions] = init;

      // The public signature checks the exact endpoint. Upstream's separate
      // init inference is unnecessary when response parsing is always JSON.
      const request = client.request as (
        method: TMethod,
        url: TPath,
        options?: object,
      ) => Promise<
        TransportResponse<ApiResponse<TPaths, { method: TMethod; url: TPath }>>
      >;
      const apiResult = await captureRequest(() => {
        return request(method, url, requestOptions);
      }, requestOptions?.signal);

      const result = prepareResult(apiResult, method, mapErrors);

      if (result.type === 'error' && onFailure) {
        report(result.error, onFailure);
      }

      return result;
    },
  };

  return api as typeof api & {
    readonly [apiClientSchema]?: (paths: TPaths) => TPaths;
  };
};

type InferredClientOptions = ApiClientOptions & { browser?: boolean };

export function createApiClient<TPaths extends object>(): <
  const TOptions extends InferredClientOptions,
>(
  options: TOptions,
) => ReturnType<typeof buildApiClient<RequestPaths<TPaths, TOptions>>>;

export function createApiClient<TPaths extends object>(
  options: ApiClientOptions,
): ReturnType<typeof buildApiClient<TPaths>>;

export function createApiClient<TPaths extends object>(
  options?: ApiClientOptions,
) {
  if (options) {
    return buildApiClient<TPaths>(options);
  }

  return <const TOptions extends InferredClientOptions>({
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Browser policy only changes request types.
    browser,
    ...clientOptions
  }: TOptions) => {
    return buildApiClient<RequestPaths<TPaths, TOptions>>(clientOptions);
  };
}
