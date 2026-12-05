import { throwError } from '../../sharred';
import type { DocumentNavigationParams } from '../types/document-navigation-params';
import { resolveDocumentUrl } from './resolve-document-url';

export const navigateDocument = ({
  target,
  replace,
  origin,
  urls,
  location,
}: DocumentNavigationParams): void => {
  const url = resolveDocumentUrl(target, origin);

  if (!urls.has(url)) {
    throwError({
      module: 'navigation',
      stage: 'document',
      message: `Document navigation URL is not allowed: ${url}`,
    });
  }

  if (replace) {
    location.replace(url);

    return;
  }

  location.assign(url);
};
