import type { ESLint } from 'eslint';
import { objectLiteralNewlines } from './rules/object-literal-newlines';
import { preferGuard } from './rules/prefer-guard';
import { preferNullishTypes } from './rules/prefer-nullish-types';
import { requirePresenter } from './rules/require-presenter';
import { readyBooleanCondition } from './rules/ready-boolean-condition';
import { singleIntentDispatch } from './rules/single-intent-dispatch';
import { noComponentState } from './rules/no-component-state';
import { requireFeatureStateSelector } from './rules/require-feature-state-selector';

export const plugin: ESLint.Plugin = {
  meta: { name: '@gost-kit/eslint-plugin' },
  // typescript-eslint still types the legacy context members removed in ESLint 10.
  // At this public boundary the implementation uses only the current APIs.
  rules: {
    'object-literal-newlines': objectLiteralNewlines as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'prefer-guard': preferGuard as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'prefer-nullish-types': preferNullishTypes as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'require-presenter': requirePresenter as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'ready-boolean-condition': readyBooleanCondition as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'single-intent-dispatch': singleIntentDispatch as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'no-component-state': noComponentState as unknown as NonNullable<
      ESLint.Plugin['rules']
    >[string],
    'require-feature-state-selector':
      requireFeatureStateSelector as unknown as NonNullable<
        ESLint.Plugin['rules']
      >[string],
  },
};

export type { PreferGuardOptions } from './types/prefer-guard-options';
