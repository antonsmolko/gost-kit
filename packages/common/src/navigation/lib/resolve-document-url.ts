import { guard, throwError } from '../../sharred';

export const resolveDocumentUrl = (target: string, origin: string): string => {
  const params = {
    module: 'navigation',
    stage: 'document',
    message: 'Document navigation requires an HTTP(S) URL',
  };
  let url: string;

  try {
    url = new URL(target, origin).href;
  } catch (error) {
    return throwError({
      ...params,
      cause: error,
    });
  }

  if (!guard.httpURL(url)) {
    throwError(params);
  }

  return url;
};
