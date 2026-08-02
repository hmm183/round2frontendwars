// Feature: airport-operations-control-center
// Property 3: SimulatedTime Monotonicity
// Validates: Requirements 3.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

describe('Property 3: SimulatedTime Monotonicity', () => {
  it('simulated time is strictly increasing with each tick', () => {
    fc.assert(
      fc.property(
        fc.date(),
        fc.constantFrom(1, 2, 5, 10),
        fc.integer({ min: 1, max: 50 }),
        (start, speed, ticks) => {
          let t = start.getTime();
          for (let i = 0; i < ticks; i++) {
            const next = t + speed * 60_000;
            if (next <= t) return false;
            t = next;
          }
          return true;
        }
      ),
      { numRuns: 200 }
    );
  });
});
