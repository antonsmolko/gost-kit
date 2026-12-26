import type { ScopedActions, ShowAlertEffect } from '@gost-kit/common';
import type { UserAction } from '../../features/user/domain/fc/action';

type ShowAlertAction = {
  type: 'ShowAlertAction';
  payload: ShowAlertEffect['payload'];
};

export type RootAction = ScopedActions<{
  users: UserAction;
  root: ShowAlertAction;
}>;
