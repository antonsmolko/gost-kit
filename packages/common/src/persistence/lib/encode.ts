import type { EncodeParams } from '../types/encode-params';

export const encode = ({ scope, version, select }: EncodeParams) => {
  const data = select(scope);

  return JSON.stringify({
    version,
    data,
  });
};
