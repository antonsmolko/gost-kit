import type { DestroyEffect } from '../domain/fc/destroy-effect';

export const createDestroyEffect = (): DestroyEffect => {
  return { type: 'DestroyEffect' };
};
