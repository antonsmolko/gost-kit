import type { FormatLogParams } from '../../types/format-log-params';

export const formatLog = ({
  module,
  stage,
  message,
}: FormatLogParams): string => {
  const prefix = stage ? `[${module}] [${stage}]` : `[${module}]`;

  return `${prefix} ${message}`;
};
