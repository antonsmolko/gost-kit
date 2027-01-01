import type { AnyFn, Vdx } from '../../types';
import type { ShowAlertEffect } from '../domain/fc/show-alert-effect';

type Alert = ShowAlertEffect['payload'];
type OnClose = AnyFn<[], void>;

/** Call onClose on every dismissal, including automatic expiry. */
export const createAlertAdapter = (
  show: AnyFn<[alert: Alert, onClose: OnClose], Vdx<Promise<void>>>,
) => {
  const visible = new Map<string, OnClose>();

  return async (alert: Alert): Promise<void> => {
    const key = `${alert.type}:${alert.message}`;

    if (visible.has(key)) {
      return;
    }

    const onClose = () => {
      // A late dismissal must not clear a newer alert with the same key.
      if (visible.get(key) === onClose) {
        visible.delete(key);
      }
    };

    visible.set(key, onClose);

    try {
      await show(alert, onClose);
    } catch (error) {
      onClose();

      throw error;
    }
  };
};
