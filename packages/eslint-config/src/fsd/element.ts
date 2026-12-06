/** Keep generated boundaries selectors in one place; project options never expose them. */
export const fsdElement = (types: string[], fileInternalPath?: string) => {
  return {
    element: {
      types: { anyOf: types },
      ...(fileInternalPath && { fileInternalPath }),
    },
  };
};
