import { guard } from '../../sharred';
import type { Ulx } from '../../types';

export const getMediaType = (headers: Headers): Ulx<string> => {
  const value = headers.get('Content-Type');

  if (guard.nlx(value)) {
    return undefined;
  }

  return value.split(';')[0].trim().toLowerCase();
};
