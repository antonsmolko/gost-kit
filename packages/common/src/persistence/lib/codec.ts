import { guard } from '../../shared';
import type { AnyFn, Rec } from '../../types';
import { project, readField, replaceField } from './fields';
import { matches, shape } from './shape';

const hash = (text: string) => {
  // FNV-1a over UTF-16 code units. This is a schema fingerprint only.
  let result = 2166136261;

  for (let index = 0; index < text.length; index += 1) {
    result = Math.imul(result ^ text.charCodeAt(index), 16777619);
  }

  return (result >>> 0).toString(16).padStart(8, '0');
};

type Options = {
  fields: readonly string[];
  version?: number;
  validate?: AnyFn<[data: Rec], boolean>;
};

export const createCodec = (
  initial: unknown,
  { fields, version: revision, validate }: Options,
) => {
  const paths = [...new Set(fields)].sort().map((field) => {
    return field.split('.');
  });
  const forbidden = new Set(['', '__proto__', 'constructor', 'prototype']);

  if (
    !paths.length ||
    paths.some((path) => {
      return (
        path.length > 8 ||
        path.some((key) => {
          return forbidden.has(key);
        })
      );
    })
  ) {
    throw new TypeError('Invalid persistence fields');
  }

  paths.forEach((path) => {
    const field = readField(initial, path);

    if (guard.record(field) && !guard.array(field)) {
      throw new TypeError('Select individual persisted fields');
    }
  });

  const defaults = project(initial, paths);
  const version = hash(JSON.stringify([revision, paths, shape(defaults)]));

  const check = (data: Rec) => {
    if (
      !matches(defaults, data, !!validate) ||
      (validate && !guard.true(validate(data)))
    ) {
      throw new TypeError('Invalid persisted data');
    }
  };
  const encode = (scope: unknown) => {
    const data = project(scope, paths);

    check(data);

    return JSON.stringify({
      version,
      data,
    });
  };
  const restore = (raw: string, current: unknown) => {
    const entry: unknown = JSON.parse(raw);

    if (!guard.record(entry) || entry.version !== version) {
      return current;
    }

    const data = project(entry.data, paths);

    check(data);

    return paths.reduce<unknown>((scope, path) => {
      return replaceField(scope, path, readField(data, path));
    }, current);
  };
  const changed = (before: unknown, after: unknown) => {
    return (
      before !== after &&
      paths.some((path) => {
        return !Object.is(readField(before, path), readField(after, path));
      })
    );
  };

  return {
    encode,
    restore,
    changed,
  };
};
