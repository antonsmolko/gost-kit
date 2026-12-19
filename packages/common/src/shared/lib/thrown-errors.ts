// Keep provenance private without adding fields to public Error instances.
import type { Ulx } from '../../types/ulx';

export const thrownErrors = new WeakMap<
  Error,
  {
    prototype: Error;
    message: string;
    cause: unknown;
    stack: Ulx<string>;
    stackGetter: PropertyDescriptor['get'];
  }
>();
