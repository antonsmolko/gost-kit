import { throwTypeError } from '../../shared';
import type { Persistence } from '../types/persistence';
import type { PersistenceOptions } from '../types/persistence-options';
import type { PersistSaveOptions } from '../types/persist-save-options';
import { createSectionMap } from './create-section-map';

export const createPersistence = <TState>(
  options: PersistenceOptions<TState>,
) => {
  const sections = createSectionMap(options);
  const all = [...sections.values()];

  const control: Persistence<TState> = {
    ready: Promise.all(
      all.map((section) => {
        return section.ready;
      }),
    ).then(() => {}),
    flush: async () => {
      await Promise.all(
        all.map((section) => {
          return section.flush();
        }),
      );
    },
    remove: async (scope) => {
      const section = sections.get(scope);

      if (!section) {
        return throwTypeError({
          module: 'persistence',
          stage: 'remove',
          message: `Unknown persistence scope: ${scope}`,
        });
      }
      await section.remove();
    },
  };

  const save = (
    before: TState,
    after: TState,
    { excluded, force = false }: PersistSaveOptions = {},
  ) => {
    sections.forEach((section, scope) => {
      if (!excluded?.includes(scope)) {
        section.save(before, after, force);
      }
    });
  };

  return {
    control,
    save,
  };
};
