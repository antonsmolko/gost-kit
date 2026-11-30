import { createApiEffectFor } from '@gost-kit/common';
import type { Paths } from '../../api/paths';
import type { RootAction } from '../types/action';

export const createApiEffect = createApiEffectFor<Paths, RootAction>();
