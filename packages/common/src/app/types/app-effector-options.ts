import type { ApiClient } from '../../api';
import type { NavigationAdapter } from '../../navigation';

export type AppEffectorOptions<TPaths extends object, TTarget = never> = {
  api: ApiClient<TPaths>;
  navigation: NavigationAdapter<TTarget>;
};
