export type ShowAlertEffect = {
  type: 'ShowAlertEffect';
  payload: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
  };
};

const createAlertFactory = (type: ShowAlertEffect['payload']['type']) => {
  return (message: string): ShowAlertEffect => {
    return {
      type: 'ShowAlertEffect',
      payload: {
        type,
        message,
      },
    };
  };
};

export const createErrorAlertEffect = createAlertFactory('error');
export const createSuccessAlertEffect = createAlertFactory('success');
export const createWarningAlertEffect = createAlertFactory('warning');
export const createInfoAlertEffect = createAlertFactory('info');
