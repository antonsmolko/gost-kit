import type { AsyncTap } from '../../types';
import type { EffectPipeline } from '../types/effect-pipeline';

export const effectPipeline = (signal?: AbortSignal): EffectPipeline => {
  // Each step wraps the previous steps. Only run() starts the first one.
  const chain = <TValue>(
    runPrevious: (next: AsyncTap<TValue>) => Promise<void>,
  ): EffectPipeline<TValue> => {
    return {
      step: (execute) => {
        return chain((next) => {
          return runPrevious(async (value) => {
            if (signal?.aborted) {
              return;
            }

            const result = await execute(value);

            await next(result);
          });
        });
      },
      run: () => {
        return runPrevious(async () => {});
      },
    };
  };

  return chain<void>((start) => {
    return start();
  });
};
