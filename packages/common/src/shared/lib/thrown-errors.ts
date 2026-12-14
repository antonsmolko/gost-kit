// Keep provenance private without adding fields to public Error instances.
export const thrownErrors = new WeakMap<
  Error,
  { message: string; cause: unknown }
>();
