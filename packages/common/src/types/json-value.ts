import type { JSONObject } from './json-object';
import type { JSONPrimitive } from './json-primitive';

export type JSONValue = JSONPrimitive | JSONValue[] | JSONObject;
