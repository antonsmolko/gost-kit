import type { AnyFn, Vdx } from '../../types';

export type NavigationRouter = {
  push: AnyFn<[path: string], Vdx<Promise<void>>>;
  replace: AnyFn<[path: string], Vdx<Promise<void>>>;
};
