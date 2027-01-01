import type { Lifetime } from './lifetime';
import type { DispatchAction } from './dispatch-action';
import type { Trigger } from './trigger';

export type DispatchActionEffect<TAction extends Trigger> = {
  type: 'DispatchActionEffect';
  lifetime?: Lifetime;
  action: DispatchAction<TAction>;
};
