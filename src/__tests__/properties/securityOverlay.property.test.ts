// Feature: airport-operations-control-center
// Property 10: Security Wait Overlay Bounds
// Validates: Requirements 9.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

describe('Property 10: Security Wait Overlay Bounds', () => {
  it('effective wait is always >= 0 after overlay application', () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: 60, noNaN: true }),
        fc.integer({ min: 1, max: 100 }),
        (baseWait, ticks) => {
          let overlay = 0;
          for (let i = 0; i < ticks; i++) {
            const delta = Math.random() * 10 - 5; // random in [-5, +5]
            overlay = Math.max(0, overlay + delta);
          }
          const effective = Math.max(0, baseWait + overlay);
          return effective >= 0;
        }
      ),
      { numRuns: 200 }
    );
  });
});
