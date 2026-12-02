import type {
  DispatchAction,
  ApiClient as CommonApiClient,
  ApiEffect,
} from '@gost-kit/common';
import type { Paths } from '../../api/paths';
import type { RootAction } from './action';

export type DispatchActionEffect = {
  type: 'DispatchActionEffect';
  action: DispatchAction<RootAction>;
};
export type RootEffect = ApiEffect<Paths, RootAction> | DispatchActionEffect;
export type ApiClient = CommonApiClient<Paths>;
