import type { PersistScope } from './persist-scope';

export type CodecOptions = Pick<
  PersistScope<string>,
  'fields' | 'version' | 'validate'
>;
