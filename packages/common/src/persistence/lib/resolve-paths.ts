const forbidden = new Set(['', '__proto__', 'constructor', 'prototype']);
const maxDepth = 8;

export const resolvePaths = (fields: readonly string[]) => {
  if (!fields.length) {
    throw new TypeError('Select at least one persisted field');
  }

  return [...new Set(fields)].map((field) => {
    const path = field.split('.');

    if (
      path.length > maxDepth ||
      path.some((key) => {
        return forbidden.has(key);
      })
    ) {
      throw new TypeError('Invalid persistence field: ' + field);
    }

    return path;
  });
};
