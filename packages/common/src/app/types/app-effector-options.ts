import type { ApiClient, ApiEffectorOptions } from '../../api';
import type { Trigger } from '../../fc';
import type { NavigationAdapter } from '../../navigation';
import type { AnyFn, Vdx } from '../../types';
import type { ShowAlertEffect } from '../domain/fc/show-alert-effect';

export type AppEffectorOptions<
  TPaths extends object,
  TTarget = never,
  TAction extends Trigger = never,
> = ApiEffectorOptions<TAction> & {
  api: ApiClient<TPaths>;
  showAlert?: AnyFn<[alert: ShowAlertEffect['payload']], Vdx<Promise<void>>>;
  navigation: NavigationAdapter<TTarget>;
};
