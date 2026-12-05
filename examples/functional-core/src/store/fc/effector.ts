import { createAppEffector, effecting, type Effector } from '@gost-kit/common';
import { navigation } from '../navigation';
import type { Paths } from '../../api/paths';
import type { RootAction } from '../types/action';
import type { ApiClient, RootEffect } from '../types/effect';

export const createEffector = (
  api: ApiClient,
): Effector<RootAction, RootEffect> => {
  return effecting(
    createAppEffector<Paths, RootAction, 'home'>({
      api,
      navigation,
    }),
  );
};
