import {
  createNavigationAdapter,
  type NavigationAdapter,
} from '@gost-kit/common';

export const navigation: NavigationAdapter<'home'> = async (effect) => {
  const adapter = createNavigationAdapter({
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
