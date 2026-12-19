import type { AnyFn, Vdx } from '../../types';
import type { WriteOperation } from '../types/write-operation';

export const createWriteQueue = (
  ready: Promise<void>,
  fail: AnyFn<[operation: WriteOperation, error: unknown], void>,
) => {
  let tail = ready;

  const enqueue = (
    operation: WriteOperation,
    run: AnyFn<[], Vdx<Promise<void>>>,
  ) => {
    const previous = tail;
    const execute = async () => {
      try {
        await previous;

        await run();
      } catch (error) {
        fail(operation, error);
      }
    };

    tail = execute();

    return tail;
  };

  return {
    enqueue,
    flush: () => {
      return tail;
    },
  };
};
