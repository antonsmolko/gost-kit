export type PersistError = {
  key: string;
  operation: 'get' | 'set' | 'remove';
  error: unknown;
};
