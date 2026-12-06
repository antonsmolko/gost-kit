export type FsdStore = {
  path: string;
  publicApi?: string;
  stateFactory?: string;
  fcTypes?: string;
  bootstrap?: string;
  components?: string[];
  /** Explicit legacy public-context consumers; never grants private store access. */
  publicConsumers?: string[];
  middleware?: string[];
  reducers?: string[];
  reducerTests?: string[];
  compositionRoots?: string[];
  /** Feature modules composed by this store, using their public entrypoints. */
  features?: string[];
  sharedFactory?: { file: string; consumers: string[] };
};
