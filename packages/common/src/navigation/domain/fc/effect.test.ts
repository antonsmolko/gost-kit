import { expect, test } from 'vitest';
import type { NavigateEffect } from './effect';

const checkEffectTypes = () => {
  type Effect = NavigateEffect<'login' | 'staff'>;

  const internal: Effect = {
    type: 'NavigateEffect',
    target: 'login',
  };
  const document: Effect = {
    type: 'NavigateEffect',
    mode: 'document',
    target: 'https://example.test',
    replace: true,
  };
  // @ts-expect-error unknown internal name
  const typo: Effect = {
    type: 'NavigateEffect',
    target: 'logni',
  };
  // @ts-expect-error document URLs require explicit document intent
  const missingFlag: Effect = {
    type: 'NavigateEffect',
    target: 'https://example.test',
  };
  // @ts-expect-error explicitly internal navigation also requires a registered name
  const internalUrl: Effect = {
    type: 'NavigateEffect',
    mode: 'router',
    target: 'https://example.test',
  };

  return [internal, document, typo, missingFlag, internalUrl];
};

test('internal targets and document intent are checked by tsc', () => {
  expect(checkEffectTypes).toBeTypeOf('function');
});
