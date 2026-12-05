import type { RootStore } from './types/store';
import { createStore } from '@gost-kit/svelte';
import { createEffector } from './fc/effector';
import { reducer } from './fc/reducer';
import { initialState } from './fc/state';
import type { ApiClient } from './types/effect';
import { fakeApi } from '../fake-api';
import { logReducer, logEffector, logger, formatLog } from '@gost-kit/common';

const log = logger();

const loggedReducer = logReducer(reducer, { isEnabled: true });

export const createRootStore = (api: ApiClient) => {
  return createStore({
    initState: initialState,
    reducer: loggedReducer,
    effector: logEffector(createEffector(api), { isEnabled: true }),
    onError: (failure) => {
      log.error(
        formatLog({
          module: 'functional-core/store',
          stage: failure.kind,
          message: 'Store operation failed',
        }),
        { ...failure },
      );
    },
  });
};

const root = createRootStore(fakeApi);

export const rootStore = (): RootStore => {
  return root;
};
