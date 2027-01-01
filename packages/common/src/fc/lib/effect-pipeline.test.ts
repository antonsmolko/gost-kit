import { expect, expectTypeOf, test, vi } from 'vitest';
import { effectPipeline } from './effect-pipeline';

test('starts on run and passes resolved values to the next step', async () => {
  const request = vi.fn(async () => {
    return { count: 2 };
  });
  const consume = vi.fn();
  const pipeline = effectPipeline()
    .step(request)
    .step((data) => {
      expectTypeOf(data).toEqualTypeOf<{ count: number }>();

      return data.count;
    })
    .step((count) => {
      expectTypeOf(count).toEqualTypeOf<number>();

      consume(count);
    });

  expect(request).not.toHaveBeenCalled();

  const pending = pipeline.run();

  expect(request).toHaveBeenCalledOnce();

  await pending;

  expect(consume).toHaveBeenCalledExactlyOnceWith(2);
});

test('rejects a step with an incompatible input type at compile time', () => {
  const pipeline = effectPipeline().step(() => {
    return 1;
  });

  // @ts-expect-error The preceding step produces a number.
  pipeline.step((name: string) => {
    return name.length;
  });
});

test('void results do not stop the pipeline', async () => {
  const last = vi.fn();

  await effectPipeline()
    .step(() => {})
    .step(last)
    .run();

  expect(last).toHaveBeenCalledOnce();
});

test('skips the first step if the lifetime already ended', async () => {
  const request = vi.fn();

  await effectPipeline(AbortSignal.abort()).step(request).run();

  expect(request).not.toHaveBeenCalled();
});

test('aborting during an async step skips all remaining steps without rejection', async () => {
  const controller = new AbortController();
  const result = Promise.withResolvers<string>();
  const map = vi.fn();
  const deliver = vi.fn();
  const pending = effectPipeline(controller.signal)
    .step(() => {
      return result.promise;
    })
    .step(map)
    .step(deliver)
    .run();

  controller.abort();

  result.resolve('stale');

  await expect(pending).resolves.toBeUndefined();

  expect(map).not.toHaveBeenCalled();

  expect(deliver).not.toHaveBeenCalled();
});

test('propagates a step error without starting the next step', async () => {
  const problem = new Error('Failure');
  const deliver = vi.fn();
  const pipeline = effectPipeline()
    .step(() => {
      throw problem;
    })
    .step(deliver);

  await expect(pipeline.run()).rejects.toBe(problem);

  expect(deliver).not.toHaveBeenCalled();
});

test('rejects with the original async failure', async () => {
  const problem = new Error('Request failed');
  const pending = effectPipeline()
    .step(async () => {
      throw problem;
    })
    .run();

  await expect(pending).rejects.toBe(problem);
});
