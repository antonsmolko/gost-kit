import type { Client } from 'openapi-fetch';
import type { PathsWithMethod } from 'openapi-typescript-helpers';
import { report } from '../../sharred';
import { captureRequest } from './capture-request';
import { prepareResult } from './prepare-result';
import type { ApiClientOptions } from '../types/api-client-options';
import type { ApiInit } from '../types/api-init';
import type { ApiMethod } from '../types/api-method';
import type { ApiResponse } from '../types/api-response';
import type { EndpointInit } from '../types/endpoint-init';
import type { TransportResponse } from '../types/transport-response';

export const createApiRequest = <TPaths extends object>(
  client: Client<TPaths>,
  { mapErrors, onFailure }: Pick<ApiClientOptions, 'mapErrors' | 'onFailure'>,
) => {
  return async <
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
  };
};
