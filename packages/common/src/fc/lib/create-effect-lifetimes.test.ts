import { expect, test } from 'vitest';
import { createEffectLifetimes } from './create-effect-lifetimes';

test('both generations are invalid before the first session reset listener runs', () => {
  const lifetimes = createEffectLifetimes();
  const page = lifetimes.capture();
  const session = lifetimes.capture('session');
  const app = lifetimes.capture('app');
  const duringAbort: boolean[] = [];

  page.signal.addEventListener('abort', () => {
    duringAbort.push(page.isCurrent(), session.isCurrent(), app.isCurrent());
  });

  lifetimes.reset('session');

  expect(duringAbort).toEqual([false, false, true]);

  expect(lifetimes.capture().signal.aborted).toBe(false);

  expect(lifetimes.capture('session').signal.aborted).toBe(false);

  expect(lifetimes.capture('app').signal).toBe(app.signal);
});
