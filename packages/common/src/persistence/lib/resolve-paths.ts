import { throwTypeError } from '../../shared';

const maxDepth = 8;

export const resolvePaths = (fields: readonly string[]) => {
  if (!fields.length) {
    throwTypeError({
      module: 'persistence',
      stage: 'configure',
      message: 'Select at least one persisted field',
    });
  }

  const selected = new Set(fields);
  const paths = [...selected].map((field) => {
    const path = field.split('.');

    if (path.length > maxDepth || path.includes('')) {
      throwTypeError({
        module: 'persistence',
        stage: 'configure',
        message: `Invalid persistence field: ${field}`,
      });
    }

    return path;
  });

  // A selected parent replaces the whole branch, including any selected children.
  return paths.filter((path) => {
    return !path.some((_, index) => {
      return index > 0 && selected.has(path.slice(0, index).join('.'));
    });
  });
};
