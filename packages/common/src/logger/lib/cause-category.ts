import { guard } from '../../shared/lib/guard';
import type { CauseCategory } from '../types/cause-category';

// Error names, messages and stacks can contain user-controlled data.
export const causeCategory = (cause: unknown): CauseCategory => {
  if (guard.typeError(cause)) {
    return 'TypeError';
  }

  if (guard.uriError(cause)) {
    return 'URIError';
  }

  return guard.error(cause) ? 'Error' : 'unknown';
};
