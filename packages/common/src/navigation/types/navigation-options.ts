import type { RouteRegistry } from './route-registry';
import type { NavigationRouter } from './navigation-router';
import type { NavigationLocation } from './navigation-location';

export type NavigationOptions<TRoutes extends RouteRegistry> = {
  routes: TRoutes;
  router: NavigationRouter;
  location: NavigationLocation;
  allowedDocumentUrls?: readonly string[];
};
