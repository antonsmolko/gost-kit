import type { PersistError } from './persist-error';

export type WriteOperation = Exclude<PersistError['operation'], 'get'>;
