import { guard } from '../../sharred';
import type { Ulx } from '../../types';

export const isJsonMediaType = (mediaType: Ulx<string>): boolean => {
  if (!guard.string(mediaType)) {
    return false;
  }

  return (
    mediaType === 'application/json' ||
    (mediaType.startsWith('application/') && mediaType.endsWith('+json'))
  );
};
