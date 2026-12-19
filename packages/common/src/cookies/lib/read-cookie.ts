export const readCookie = (key: string) => {
  const prefix = encodeURIComponent(key) + '=';
  const cookie = document.cookie.split(';').find((item) => {
    return item.trimStart().startsWith(prefix);
  });

  return cookie
    ? decodeURIComponent(cookie.trimStart().slice(prefix.length))
    : null;
};
