import type { DispatchAction } from './dispatch-action';
import type { Trigger } from './trigger';

export type DispatchActionEffect<TAction extends Trigger> = {
  type: 'DispatchActionEffect';
  action: DispatchAction<TAction>;
};
