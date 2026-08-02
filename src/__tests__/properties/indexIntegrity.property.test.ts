// Feature: airport-operations-control-center
// Property 7: Cross-Dataset Index Integrity
// Validates: Requirements 6.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { buildIndexMaps } from '../../lib/indexMaps';
import type { Passenger } from '../../types';

describe('Property 7: Cross-Dataset Index Integrity', () => {
  it('flightPassengers map contains only passengers with matching flight_id', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            flight_id: fc.constantFrom('F1', 'F2', 'F3'),
            passenger_id: fc.uuid(),
            name: fc.string(),
            seat: fc.string(),
            boarding_group: fc.nat(),
            check_in_time: fc.constant(''),
            boarding_time: fc.constant(''),
            special_assistance: fc.constant(''),
          }),
          { minLength: 0, maxLength: 50 }
        ),
        (passengers) => {
          const maps = buildIndexMaps(
            [],
            [],
            passengers as Passenger[],
            [],
            [],
            [],
            []
          );
          for (const [flightId, paxList] of maps.flightPassengers.entries()) {
            if (paxList.some((p) => p.flight_id !== flightId)) return false;
          }
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
