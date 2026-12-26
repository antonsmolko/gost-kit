import type { AnyFn, GeneratePaths } from '../../types';

// A path through an optional parent may be missing, so its value is unknown.
type FieldValue<
  TValue,
  TPath extends string,
> = TPath extends `${infer TKey}.${infer TRest}`
  ? TKey extends keyof TValue
    ? FieldValue<TValue[TKey], TRest>
    : unknown
  : TPath extends keyof TValue
    ? TValue[TPath]
    : unknown;

// Check the entire selected branch, including nested fields on interfaces.
type Persistable<TValue> = TValue extends string | number | boolean | null
  ? TValue
  : TValue extends readonly unknown[]
    ? readonly Persistable<TValue[number]>[]
    : TValue extends AnyFn | Date | Iterable<unknown>
      ? never
      : TValue extends object
        ? { [TKey in keyof TValue]: Persistable<TValue[TKey]> }
        : never;

type SelectField<TScope, TPath extends string> = TPath extends string
  ? FieldValue<TScope, TPath> extends Persistable<FieldValue<TScope, TPath>>
    ? TPath
    : never
  : never;

export type PersistField<TScope> = SelectField<TScope, GeneratePaths<TScope>>;
