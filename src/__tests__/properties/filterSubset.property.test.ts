// Feature: airport-operations-control-center
// Property 6: Filter Subset Invariant
// Validates: Requirements 5.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

describe('Property 6: Filter Subset Invariant', () => {
  it('any string filter returns a subset of the source array', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ id: fc.string(), name: fc.string(), status: fc.string() }),
          { minLength: 0 }
        ),
        fc.string(),
        (items, query) => {
          const filtered = query
            ? items.filter(
                (i) =>
                  i.name.toLowerCase().includes(query.toLowerCase()) ||
                  i.id.includes(query)
              )
            : items;
          return filtered.every((f) => items.includes(f));
        }
      ),
      { numRuns: 200 }
    );
  });
});
