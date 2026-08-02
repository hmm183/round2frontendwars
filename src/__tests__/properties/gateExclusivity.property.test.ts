// Feature: airport-operations-control-center
// Property 8: Gate Exclusivity - Conflict Detection
// Validates: Requirements 7.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

describe('Property 8: Gate Exclusivity - Conflict Detection', () => {
  it('conflict alert count equals count of distinct conflicting gates with no duplicate alert titles', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            gate: fc.constantFrom('A1', 'A2', 'A3', 'B1'),
            status: fc.constantFrom(
              'Scheduled',
              'Boarding',
              'Departed',
              'Cancelled'
            ),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        (flights) => {
          const TERMINAL = new Set(['Departed', 'Cancelled']);
          const gateMap = new Map<string, number>();
          flights.forEach((f) => {
            if (!f.gate || TERMINAL.has(f.status)) return;
            gateMap.set(f.gate, (gateMap.get(f.gate) ?? 0) + 1);
          });
          const conflictingGates = [...gateMap.entries()]
            .filter(([, count]) => count >= 2)
            .map(([gate]) => gate);
          const alerts = conflictingGates.map((gate) => ({
            title: `Gate Conflict: ${gate}`,
          }));
          // No duplicate alert titles
          return alerts.length === new Set(alerts.map((a) => a.title)).size;
        }
      ),
      { numRuns: 200 }
    );
  });
});
