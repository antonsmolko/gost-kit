import type { RootState } from './state';
import type {
  AppAction,
  ScopedActions,
  ShowAlertEffect,
} from '@gost-kit/common';
import type { UserAction } from '../../features/user/domain/fc/action';

type ShowAlertAction = {
  type: 'ShowAlertAction';
  payload: ShowAlertEffect['payload'];
};

export type RootAction = ScopedActions<{
  app: AppAction<'home', RootState> | ShowAlertAction;
  users: UserAction;
}>;
