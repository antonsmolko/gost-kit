import type { RootStore } from './types/store';
import { createStore } from '@gost-kit/svelte';
import { createRootEffector } from './fc/effector';
import { rootReducer } from './fc/reducer';
import { initialState } from './fc/state';
import type { ApiClient } from './types/effect';
import { fakeApi } from '../fake-api';
import {
  createRetryManager,
  logReducer,
  logEffector,
  logger,
  formatLog,
} from '@gost-kit/common';

const loggedReducer = logReducer(rootReducer, { isEnabled: true });

export const createRootStore = (
  api: ApiClient,
  retry = createRetryManager(),
) => {
  const effector = createRootEffector(
    api,
    (alert) => {
      return store.dispatch('app/ShowAlertAction', alert);
    },
    retry,
  );
  const store: RootStore = createStore({
    initState: initialState,
    reducer: loggedReducer,
    effector: logEffector(effector, { isEnabled: true }),
    onError: (failure) => {
      logger.error(
        formatLog({
          module: 'functional-core/store',
          stage: failure.kind,
          message: 'Store operation failed',
        }),
        { ...failure },
      );
    },
  });

  return store;
};

export const rootRetry = createRetryManager();
const root = createRootStore(fakeApi, rootRetry);

export const rootStore = (): RootStore => {
  return root;
};
