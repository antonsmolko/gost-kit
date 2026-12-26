import { expectTypeOf, test } from 'vitest';
import type { PersistField } from '../..';

interface Filters {
  city: string;
  tags: readonly string[];
}

test('selects JSON branches and individual fields but excludes unsupported values', () => {
  type State = {
    filters: Filters;
    optional?: { date: Date; city: string };
    date: Date;
    cache: Set<string>;
    byId: ReadonlyMap<number, string>;
    callback: () => void;
    mixed: { page: number; cache: Set<string> };
  };

  expectTypeOf<PersistField<State>>().toEqualTypeOf<
    'filters' | 'filters.city' | 'filters.tags' | 'mixed.page'
  >();
});
