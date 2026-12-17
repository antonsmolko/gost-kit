type ChildPath<
  TPath extends string,
  TKey extends string,
> = TPath extends `${TKey}.${infer TRest}` ? TRest : never;

export type PersistData<TPath extends string> = {
  [
    TKey in TPath as TKey extends `${infer THead}.${string}` ? THead : TKey
  ]: TKey extends `${infer THead}.${string}`
    ? PersistData<ChildPath<TPath, THead>>
    : unknown;
};
