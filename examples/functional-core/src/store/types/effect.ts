import type { AppEffect, ApiClient as CommonApiClient } from '@gost-kit/common';
import type { Paths } from '../../api/paths';
import type { RootAction } from './action';

export type RootEffect = AppEffect<Paths, RootAction, 'home'>;
export type ApiClient = CommonApiClient<Paths>;
