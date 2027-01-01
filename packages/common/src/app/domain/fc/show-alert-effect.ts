import type { Lifetime } from '../../../fc';

export type ShowAlertEffect = {
  type: 'ShowAlertEffect';
  lifetime?: Lifetime;
  payload: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
  };
};
