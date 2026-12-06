import type { FsdRole } from './fsd-role';

export type FsdModule = {
  path: string;
  role: FsdRole;
  /** Public route integration entry, relative to a feature module. */
  routing?: string;
  /** Stand route registry allowed to compose feature routing entries. */
  routingRegistry?: string;
};
