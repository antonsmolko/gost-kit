import type { PersistenceOptions } from '../types/persistence-options';
import { createSection } from './create-section';
import { resolveScopes } from './resolve-scopes';
import { validateScopes } from './validate-scopes';

export const createSectionMap = <TState>(
  options: PersistenceOptions<TState>,
) => {
  const scopes = resolveScopes(options.persist);

  validateScopes(scopes, options.readState());

  return new Map(
    scopes.map((config) => {
      return [config.scope, createSection(config, options)] as const;
    }),
  );
};
