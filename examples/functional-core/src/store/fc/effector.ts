import type { RootState } from '../types/state';
import {
  createAppEffector,
  effecting,
  type RetryManager,
  type Effector,
  type AppEffectorOptions,
} from '@gost-kit/common';
import { navigation } from '../navigation';
import type { Paths } from '../../api/paths';
import type { RootAction } from '../types/action';
import type { ApiClient, RootEffect } from '../types/effect';

export const createRootEffector = (
  api: ApiClient,
  showAlert?: AppEffectorOptions<Paths>['showAlert'],
  retry?: RetryManager,
): Effector<RootAction, RootEffect> => {
  return effecting(
    createAppEffector<Paths, RootAction, 'home', RootState>({
      api,
      navigation,
      retry,
      showAlert,
    }),
  );
};
