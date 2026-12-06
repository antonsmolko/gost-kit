import type { FsdModule } from './fsd-module';
import type { FsdStore } from './fsd-store';

export type FsdOptions = {
  /** Conventional FSD source root. Defaults to src. */
  root?: string;
  /** Source project used for aliases and resolver setup, relative to tsconfigRootDir. */
  tsconfig?: string;
  rootFiles?: string[];
  /** UI library root; components expose their own index.ts. */
  ui?: string;
  modules?: FsdModule[];
  stores?: FsdStore[];
};
