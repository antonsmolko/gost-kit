export type ShowAlertEffect = {
  type: 'ShowAlertEffect';
  payload: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
  };
};
