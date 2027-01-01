import type { RootState } from './state';
import type { AppEffect, ApiClient as CommonApiClient } from '@gost-kit/common';
import type { Paths } from '../../api/paths';
import type { RootAction } from './action';

export type RootEffect = AppEffect<Paths, RootAction, 'home', RootState>;
export type ApiClient = CommonApiClient<Paths>;
