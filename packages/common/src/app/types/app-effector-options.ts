import type { ApiClient, ApiEffectorOptions } from '../../api';
import type { Trigger } from '../../fc';
import type { NavigationAdapter } from '../../navigation';

export type AppEffectorOptions<
  TPaths extends object,
  TTarget = never,
  TAction extends Trigger = never,
> = ApiEffectorOptions<TAction> & {
  api: ApiClient<TPaths>;
  navigation: NavigationAdapter<TTarget>;
};
