import type {
  DispatchAction,
  ApiClient as CommonApiClient,
  AppEffect,
} from '@gost-kit/common';
import type { Paths } from '../../api/paths';
import type { RootAction } from './action';

export type DispatchActionEffect = {
  type: 'DispatchActionEffect';
  action: DispatchAction<RootAction>;
};
export type RootEffect = AppEffect | DispatchActionEffect;
export type ApiClient = CommonApiClient<Paths>;
