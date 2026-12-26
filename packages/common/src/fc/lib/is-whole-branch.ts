export const isWholeBranch = (paths: readonly PropertyKey[][]) => {
  return paths.some((path) => {
    return path.length === 1;
  });
};
