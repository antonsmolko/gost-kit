import {
  createDispatch,
  createReset,
  createPersistence,
  type PersistSaveOptions,
  type Reset,
  type Store,
  type StoreConfig,
  type Trigger,
} from '@gost-kit/common';

export const createStore = <
  TState,
  TAction extends Trigger,
  TEffect extends Trigger,
>({
  persist,
  initState,
  reducer,
  effector,
  onError,
}: StoreConfig<TState, TAction, TEffect>): Store<TState, TAction> => {
  // Reducers replace complete immutable state; deep proxies are unnecessary.
  let state = $state.raw(initState());

  const readState = () => {
    return state;
  };
  const writeState = (next: TState) => {
    state = next;
  };

  const persistence = persist
    ? createPersistence<TState>({
        persist,
        readState,
        writeState,
      })
    : undefined;
  const commit = (next: TState, options?: PersistSaveOptions) => {
    const previous = state;

    writeState(next);

    persistence?.save(previous, next, options);
  };
  const dispatch = createDispatch<TState, TAction, TEffect>({
    readState,
    writeState: persistence ? commit : writeState,
    reducer,
    effector,
    onError,
  });
  const resetConfig = {
    initState,
    readState,
    writeState,
    onError,
  };
  const reset: Reset<TState> = persistence
    ? (options) => {
        createReset<TState>({
          ...resetConfig,
          writeState: (next) => {
            return commit(next, {
              force: true,
              excluded: options?.excluded,
            });
          },
        })(options);
      }
    : createReset<TState>(resetConfig);

  return {
    get state() {
      return state;
    },
    dispatch,
    reset,
    ...(persistence && { persistence: persistence.control }),
  };
};
