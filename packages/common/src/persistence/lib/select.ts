import { guard, throwTypeError } from '../../shared';
import type { SelectParams } from '../types/select-params';

export const select = ({ scope, project, validate }: SelectParams) => {
  const data = project(scope);

  if (validate && !guard.true(validate(data))) {
    throwTypeError({
      module: 'persistence',
      stage: 'validate',
      message: 'Invalid persisted data',
    });
  }

  return data;
};
