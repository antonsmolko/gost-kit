import { appErrors, guard } from '@gost-kit/common';
import type { UserState } from '../domain/fc/state';

type UserViewState = {
  email: string;
  emailError: string;
  status: UserState['status'];
  isLoading: boolean;
  submitDisabled: boolean;
  submitLabel: string;
  loadedUser: UserState['data'];
  hasLoadedUser: boolean;
  loadedUserName: string;
  loadedUserEmail: string;
};

export const userPresenter = ({
  state,
  remaining = 0,
}: {
  state: UserState;
  remaining?: number;
}): UserViewState => {
  return {
    email: state.email,
    emailError:
      appErrors.getMessage({
        errors: state.errors,
        path: ['email'],
      }) ?? '',
    status: state.status,
    isLoading: state.status === 'loading',
    submitDisabled: state.status === 'loading' || remaining > 0,
    submitLabel: remaining > 0 ? `Retry in ${remaining}s` : 'Load user',
    loadedUser: state.data,
    hasLoadedUser: !guard.nlx(state.data),
    loadedUserName: state.data?.name ?? '',
    loadedUserEmail: state.data?.email ?? '',
  };
};
