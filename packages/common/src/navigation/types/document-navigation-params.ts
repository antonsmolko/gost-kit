import type { NavigationLocation } from './navigation-location';

export type DocumentNavigationParams = {
  target: string;
  replace?: boolean;
  origin: string;
  urls: ReadonlySet<string>;
  location: NavigationLocation;
};
