import { HTTP_STATUS } from '../constants/http-status';
import { parseRetryAfter } from './parse-retry-after';
import { guard } from '../../shared';
import { getMediaType } from './get-media-type';
import { isJsonMediaType } from './is-json-media-type';
import type { ApiClientOptions } from '../types/api-client-options';
import type { ApiMethod } from '../types/api-method';
import type { ApiResult } from '../types/api-result';
import type { TransportData } from '../types/transport-data';
import type { TransportResponse } from '../types/transport-response';
import type { Ulx } from '../../types';

// HEAD has no response body, regardless of a schema's content declaration.
type PrepareResult = <
  TResponse extends TransportResponse<unknown>,
  TMethod extends ApiMethod,
>(
  result: ApiResult<TResponse>,
  method: TMethod,
  mapErrors?: ApiClientOptions['mapErrors'],
) => ApiResult<TMethod extends 'head' ? undefined : TransportData<TResponse>>;

export const prepareResult = (<TData>(
  result: ApiResult<TransportResponse<TData>>,
  method: ApiMethod,
  mapErrors?: ApiClientOptions['mapErrors'],
): ApiResult<Ulx<TData>> => {
  if (result.type === 'error') {
    return result;
  }

  // openapi-fetch owns decoding; schema-derived types are not runtime validators.
  const { data: transport } = result;
  const { response } = transport;

  if (!response.ok) {
    const retryAt =
      response.status === HTTP_STATUS.TOO_MANY_REQUESTS
        ? parseRetryAfter(response.headers.get('Retry-After'))
        : undefined;
    const body = 'error' in transport ? transport.error : undefined;

    return {
      type: 'error',
      error: {
        kind: 'http',
        ...(!guard.ulx(retryAt) && { retryAt }),
        status: response.status,
        errors: mapErrors?.(body, response) ?? [],
      },
    };
  }

  if (method === 'head') {
    return {
      type: 'ok',
      data: undefined,
    };
  }

  if ('data' in transport) {
    const { data } = transport;
    const mediaType = getMediaType(response.headers);
    const isEmpty =
      response.status === HTTP_STATUS.NO_CONTENT ||
      (response.status === HTTP_STATUS.ACCEPTED && guard.ulx(data));
    const isJson = !guard.ulx(data) && isJsonMediaType(mediaType);

    if (isEmpty || isJson) {
      return {
        type: 'ok',
        data,
      };
    }
  }

  return {
    type: 'error',
    error: {
      kind: 'contract',
      status: response.status,
      errors: [],
    },
  };
}) as PrepareResult;
