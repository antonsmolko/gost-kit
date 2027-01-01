import {
  createStoreRuntime,
  createReset,
  createPersistence,
  type PersistSaveOptions,
  type Reset,
  type Store,
  type StoreConfig,
  type Trigger,
  type Lifetime,
} from '@gost-kit/common';

export const createStore = <
  TState,
  TAction extends Trigger,
  TEffect extends Trigger & { lifetime?: Lifetime },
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
        writeState: (next) => {
          if (!runtime.signal.aborted) {
            writeState(next);
          }
        },
      })
    : undefined;
  const commit = (next: TState, options?: PersistSaveOptions) => {
    const previous = state;

    writeState(next);

    persistence?.save(previous, next, options);
  };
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

  const runtime = createStoreRuntime<TState, TAction, TEffect>(
    {
      readState,
      writeState: persistence ? commit : writeState,
      reducer,
      effector,
      onError,
    },
    reset,
  );

  return {
    get state() {
      return state;
    },
    dispatch: runtime.dispatch,
    reset: runtime.reset,
    destroy: runtime.destroy,
    ...(persistence && { persistence: persistence.control }),
  };
};
