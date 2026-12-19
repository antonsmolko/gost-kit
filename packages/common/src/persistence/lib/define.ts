import type { PersistData } from '../types/persist-data';
import type { PersistScope } from '../types/persist-scope';

export const define = {
  persistScope: <const TField extends string>(
    options: PersistScope<TField, PersistData<NoInfer<TField>>>,
  ): PersistScope<TField> => {
    // The codec projects every selected path before invoking validate.
    // Only the keys are known here. Values still require runtime guards.
    return options as PersistScope<TField>;
  },
};
