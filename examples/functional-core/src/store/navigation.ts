import {
  createNavigationAdapter,
  type NavigationAdapter,
  type Ulx,
} from '@gost-kit/common';

let adapter: Ulx<NavigationAdapter<'home'>>;

export const navigation: NavigationAdapter<'home'> = async (effect) => {
  adapter ??= createNavigationAdapter({
    routes: { home: { path: '/' } },
    router: {
      push: (path) => {
        window.history.pushState(null, '', path);
      },
      replace: (path) => {
        window.history.replaceState(null, '', path);
      },
    },
    location: window.location,
  });

  await adapter(effect);
};
