import type { PersistenceOptions } from '../types/persistence-options';
import type { PersistenceSection } from '../types/persistence-section';
import { createSection } from './create-section';
import { resolveScopes } from './resolve-scopes';

export const createSections = <TState>(options: PersistenceOptions<TState>) => {
  const sections = new Map<keyof TState & string, PersistenceSection<TState>>();

  resolveScopes(options).forEach((config) => {
    sections.set(config.scope, createSection(config, options));
  });

  return sections;
};
