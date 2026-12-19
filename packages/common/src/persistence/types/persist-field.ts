import type { AnyFn } from '../../types';

type Path<TValue, TDepth extends unknown[]> = TDepth['length'] extends 8
  ? never
  : {
      [TKey in keyof TValue & string]-?: TKey extends
        '' | `${string}.${string}` | '__proto__' | 'constructor' | 'prototype'
        ? never
        : TValue[TKey] extends AnyFn | Date
          ? never
          : TValue[TKey] extends readonly unknown[]
            ? TKey
            : TValue[TKey] extends object
              ? `${TKey}.${Path<TValue[TKey], [...TDepth, unknown]>}`
              : TValue[TKey] extends string | number | boolean | null
                ? TKey
                : never;
    }[keyof TValue & string];

export type PersistField<TScope> = TScope extends readonly unknown[]
  ? never
  : TScope extends object
    ? Path<TScope, []>
    : never;
