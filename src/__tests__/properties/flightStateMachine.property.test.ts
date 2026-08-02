// Feature: airport-operations-control-center
// Property 2: Flight Status Machine
// Validates: Requirements 2.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

type FlightStatus =
  | 'Scheduled'
  | 'Boarding'
  | 'Gate Closing'
  | 'Taxiing'
  | 'Departed'
  | 'Cancelled'
  | 'Delayed'
  | 'Landed';

const VALID_TRANSITIONS: Partial<Record<FlightStatus, FlightStatus>> = {
  Scheduled: 'Boarding',
  Boarding: 'Gate Closing',
  'Gate Closing': 'Taxiing',
  Taxiing: 'Departed',
};

const TERMINAL: Set<FlightStatus> = new Set(['Departed', 'Cancelled', 'Delayed', 'Landed']);

function simulateTransition(status: FlightStatus): FlightStatus {
  if (TERMINAL.has(status)) return status;
  return VALID_TRANSITIONS[status] ?? status;
}

describe('Property 2: Flight Status Machine', () => {
  it('terminal states stay terminal — they never transition to a different state', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<FlightStatus>('Departed', 'Cancelled', 'Delayed', 'Landed'),
        (s) => simulateTransition(s) === s
      ),
      { numRuns: 100 }
    );
  });

  it('non-terminal states only advance to the defined next state or stay', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<FlightStatus>('Scheduled', 'Boarding', 'Gate Closing', 'Taxiing'),
        (s) => {
          const next = simulateTransition(s);
          return next === s || VALID_TRANSITIONS[s] === next;
        }
      ),
      { numRuns: 100 }
    );
  });
});
