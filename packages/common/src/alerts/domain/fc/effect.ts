import type { EffectLifetime } from '../../../fc';

export type ShowAlertEffect = {
  type: 'ShowAlertEffect';
  lifetime?: EffectLifetime;
  payload: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
  };
};
