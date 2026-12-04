import type { ApiClient } from './api-client';
import type { ApiClientOptions } from './api-client-options';
import type { ApiConfig } from './api-config';
import type { ApiPaths } from './api-paths';

export type ApiClientFactory = {
  <TPaths extends object>(options: ApiClientOptions): ApiClient<TPaths>;
  <const TConfig extends ApiConfig>(
    config: TConfig & ([ApiPaths<TConfig>] extends [never] ? never : unknown),
    options: Omit<ApiClientOptions, 'headers'>,
  ): ApiClient<ApiPaths<TConfig>>;
};
