import { guard } from '../../shared';
import type { RestoreParams } from '../types/restore-params';
import { readField } from './read-field';
import { replaceField } from './replace-field';

export const restore = ({
  raw,
  current,
  version,
  paths,
  select,
}: RestoreParams) => {
  const entry: unknown = JSON.parse(raw);

  if (!guard.record(entry) || entry.version !== version) {
    return current;
  }

  const data = select(entry.data);

  return paths.reduce<unknown>((scope, path) => {
    return replaceField(scope, path, readField(data, path));
  }, current);
};
