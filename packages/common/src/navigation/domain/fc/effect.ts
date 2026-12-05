export type NavigateEffect<TTarget> = {
  type: 'NavigateEffect';
  replace?: boolean;
} & (
  | { mode?: 'router'; target: TTarget }
  | {
      /** Load a document through location.assign/replace. */
      mode: 'document';
      target: string;
    }
);
