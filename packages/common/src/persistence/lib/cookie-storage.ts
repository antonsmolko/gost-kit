import type { PersistStorage } from '../types/persist-storage';

const get = (key: string) => {
  const prefix = encodeURIComponent(key) + '=';
  const cookie = document.cookie.split(';').find((item) => {
    return item.trimStart().startsWith(prefix);
  });

  return cookie
    ? decodeURIComponent(cookie.trimStart().slice(prefix.length))
    : null;
};

const write = (key: string, value: string, seconds: number) => {
  document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Path=/; Max-Age=${seconds}; SameSite=Lax`;

  if (get(key) !== (seconds ? value : null)) {
    throw new Error('Cookie write was not applied');
  }
};

export const cookieStorage: PersistStorage = {
  get,
  set: (key, value) => {
    return write(key, value, 31536000);
  },
  remove: (key) => {
    return write(key, '', 0);
  },
};
