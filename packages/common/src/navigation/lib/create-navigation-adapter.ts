import type { Rec } from '../../types';
import { throwError } from '../../sharred';
import type { RouteRegistry } from '../types/route-registry';
import type { NavigationAdapter } from '../types/navigation-adapter';
import type { NavigationOptions } from '../types/navigation-options';
import { navigateDocument } from './navigate-document';

export const createNavigationAdapter = <const TRoutes extends RouteRegistry>({
  routes,
  router,
  location,
  allowedDocumentUrls = [],
}: NavigationOptions<TRoutes>): NavigationAdapter<keyof TRoutes & string> => {
  const paths = Object.entries(routes).reduce<Rec<string>>(
    (result, [name, route]) => {
      return {
        ...result,
        [name]: route.path,
      };
    },
    {},
  );
  const { origin } = location;
  const urls = new Set(
    allowedDocumentUrls.map((target) => {
      return new URL(target, origin).href;
    }),
  );

  return async (effect) => {
    if (effect.mode === 'document') {
      navigateDocument({
        target: effect.target,
        replace: effect.replace,
        origin,
        urls,
        location,
      });

      return;
    }

    if (!Object.hasOwn(paths, effect.target)) {
      throwError({
        module: 'navigation',
        stage: 'router',
        message: `Unknown navigation target: ${effect.target}`,
      });
    }

    if (effect.replace) {
      await router.replace(paths[effect.target]);

      return;
    }

    await router.push(paths[effect.target]);
  };
};
