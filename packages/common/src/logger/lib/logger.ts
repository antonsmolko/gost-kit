import type { Rec } from '../../types';
import type { Logger } from '../types/logger';
import { guard, noop } from '../../sharred';

const info = (message: string, payload?: Rec) => {
  const args = ['📟 %c%s', 'color:teal;font-weight:bold', message];

  if (!guard.ulx(payload)) {
    console.log(...args, payload);
  } else {
    console.log(...args);
  }
};

const error = (failure: string | Error, payload?: Rec) => {
  const args: unknown[] = guard.string(failure)
    ? ['❗ %c%s', 'color:red;font-weight:bold', failure]
    : [failure];

  if (!guard.ulx(payload)) {
    console.error(...args, payload);
  } else {
    console.error(...args);
  }
};

export const logger: Logger = {
  info,
  error,
  trace: noop.sync,
  debug: noop.sync,
  warn: noop.sync,
};
