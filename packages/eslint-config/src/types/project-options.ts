export type ProjectOptions = {
  source?: string[];
  browser?: string[];
  node?: string[];
  tests?: string[];
  generated?: string[];
  ignores?: string[];
  defaultExports?: string[];
  iteration?: string[];
  sequentialAsync?: string[];
  mutableCounters?: Record<string, string[]>;
  typescript?: { defaultProject?: string; allowDefaultProject?: string[] };
  guard?: { source: string; implementation: string };
};
