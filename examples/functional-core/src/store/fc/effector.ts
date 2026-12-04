import {
  createApiEffector,
  define,
  effecting,
  type Effector,
} from '@gost-kit/common';
import type { Paths } from '../../api/paths';
import type { RootAction } from '../types/action';
import type {
  ApiClient,
  DispatchActionEffect,
  RootEffect,
} from '../types/effect';

const shellEffector = define.effector<RootAction, DispatchActionEffect>({
  DispatchActionEffect: async ({ effect, dispatch }) => {
    await dispatch(effect.action);
  },
});

export const createEffector = (
  api: ApiClient,
): Effector<RootAction, RootEffect> => {
  const apiEffector = createApiEffector<Paths, RootAction>(api);

  return effecting(apiEffector, shellEffector);
};
