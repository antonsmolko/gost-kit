import type { FsdRole } from './fsd-role';

export type FsdModule = {
  path: string;
  role: FsdRole;
  /** Custom feature scopes are owned by their group/store; opt in for a standalone public slice. */
  public?: boolean;
  /** Public route integration entry, relative to a feature module. */
  routing?: string;
  /** Stand route registry allowed to compose feature routing entries. */
  routingRegistry?: string;
};
