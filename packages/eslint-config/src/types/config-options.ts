import type { FsdOptions } from './fsd-options';
import type { ConfigProfile } from './config-profile';
import type { ProjectOptions } from './project-options';

export type ConfigOptions = {
  /** Absolute root of the consuming project's TypeScript configuration. */
  tsconfigRootDir: string;
  /** Enable rules that import helpers from @gost-kit/common. */
  common?: boolean;
  profiles?: ConfigProfile[];
  project?: ProjectOptions;
  fsd?: FsdOptions;
};
