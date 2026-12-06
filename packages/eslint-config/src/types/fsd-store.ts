export type FsdStore = {
  path: string;
  /** Explicit entrypoints only; omitted targets grant no corresponding access. */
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
  /** Owned feature scopes composed by this store through their public entrypoints. */
  features?: string[];
  sharedFactory?: { file: string; consumers: string[] };
};
