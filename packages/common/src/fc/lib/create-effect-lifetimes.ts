import type { ResetLifetime } from '../types/reset-lifetime';
import type { EffectLifetime } from '../types/effect-lifetime';

export type CapturedLifetime = {
  signal: AbortSignal;
  isCurrent: () => boolean;
};

export const createEffectLifetimes = () => {
  const controllers = {
    page: new AbortController(),
    session: new AbortController(),
    app: new AbortController(),
  };

  const { signal } = controllers.app;

  const destroy = () => {
    if (signal.aborted) {
      return;
    }

    // abort() marks the signal before invoking cleanup, including reentrant destroy().
    controllers.app.abort();

    controllers.session.abort();

    controllers.page.abort();
  };

  const reset = (depth: ResetLifetime = 'page') => {
    if (signal.aborted) {
      return;
    }

    // Retire both generations before any abort listener can dispatch.
    const { page } = controllers;
    const session = depth === 'session' ? controllers.session : undefined;

    controllers.page = new AbortController();

    if (session) {
      controllers.session = new AbortController();
    }

    page.abort();

    session?.abort();
  };

  const capture = (lifetime: EffectLifetime = 'page'): CapturedLifetime => {
    const current = controllers[lifetime];

    return {
      signal: current.signal,
      isCurrent: () => {
        return !signal.aborted && current === controllers[lifetime];
      },
    };
  };

  return {
    signal,
    reset,
    destroy,
    capture,
  };
};
