import { withLocalStorage } from './with-local-storage';

export const createLocalStorage = () => {
  return {
    get: (key: string) => {
      return withLocalStorage('get', (storage) => {
        return storage.getItem(key);
      });
    },
    set: (key: string, value: string) => {
      withLocalStorage('set', (storage) => {
        storage.setItem(key, value);
      });
    },
    remove: (key: string) => {
      withLocalStorage('remove', (storage) => {
        storage.removeItem(key);
      });
    },
  };
};
