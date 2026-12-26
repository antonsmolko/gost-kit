import { expectTypeOf, test } from 'vitest';
import type { GeneratePaths, Nlx } from '..';

interface Filters {
  city: string;
  tags: readonly string[];
}

test('generates parent and child paths through optional and nullable records', () => {
  type State = {
    orders?: { filters: Nlx<Filters> };
    cache: Set<string>;
    byId: ReadonlyMap<number, string>;
    createdAt: Date;
    items: Iterable<number>;
    callback: () => void;
  };

  expectTypeOf<GeneratePaths<State>>().toEqualTypeOf<
    | 'orders'
    | 'orders.filters'
    | 'orders.filters.city'
    | 'orders.filters.tags'
    | 'cache'
    | 'byId'
    | 'createdAt'
    | 'items'
    | 'callback'
  >();
});

test('stops at union branches and skips ambiguous path segments', () => {
  type Variant = { kind: 'one' } | { kind: 'two' };

  expectTypeOf<GeneratePaths<Variant>>().toBeNever();

  expectTypeOf<
    GeneratePaths<{
      choice: Variant;
      'literal.key': string;
      '': boolean;
      7: number;
    }>
  >().toEqualTypeOf<'choice'>();
});

test('keeps declared keys but does not generate paths through dynamic entries', () => {
  type User = { city: string };
  type State = {
    users: Record<string, User>;
    offices: Record<'main' | 'branch', User>;
  };

  expectTypeOf<GeneratePaths<Record<string, User>>>().toBeNever();

  expectTypeOf<GeneratePaths<State>>().toEqualTypeOf<
    | 'users'
    | 'offices'
    | 'offices.main'
    | 'offices.main.city'
    | 'offices.branch'
    | 'offices.branch.city'
  >();
});

test('limits recursive paths to eight segments', () => {
  interface NodeState {
    next?: NodeState;
  }

  type Paths = GeneratePaths<NodeState>;

  expectTypeOf<'next.next.next.next.next.next.next.next'>().toExtend<Paths>();

  expectTypeOf<'next.next.next.next.next.next.next.next.next'>().not.toExtend<Paths>();
});
