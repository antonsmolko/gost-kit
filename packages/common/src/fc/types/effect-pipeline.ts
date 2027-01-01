import type { AsyncNoop } from '../../types';

export type EffectPipeline<TValue = void> = {
  step: <TNext>(
    execute: (value: TValue) => TNext,
  ) => EffectPipeline<Awaited<TNext>>;
  run: AsyncNoop;
};
