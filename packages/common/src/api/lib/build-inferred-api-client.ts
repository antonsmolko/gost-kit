import { buildApiClient } from './build-api-client';
import type { InferredApiClientOptions } from '../types/inferred-api-client-options';
import type { RequestPaths } from '../types/request-paths';

export const buildInferredApiClient = <TPaths extends object>(): (<
  const TOptions extends InferredApiClientOptions,
>(
  options: TOptions,
) => ReturnType<typeof buildApiClient<RequestPaths<TPaths, TOptions>>>) => {
  return <const TOptions extends InferredApiClientOptions>({
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Browser policy only changes request types.
    browser,
    ...clientOptions
  }: TOptions) => {
    return buildApiClient<RequestPaths<TPaths, TOptions>>(clientOptions);
  };
};
