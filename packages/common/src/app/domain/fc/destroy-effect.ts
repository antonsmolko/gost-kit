import type { Lifetime } from '../../../fc';

export type DestroyEffect = {
  type: 'DestroyEffect';
  lifetime?: Lifetime;
};
