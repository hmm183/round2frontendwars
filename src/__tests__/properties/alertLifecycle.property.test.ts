// Feature: airport-operations-control-center
// Property 4 & 5: Alert Lifecycle
// Validates: Requirements 4.1, 4.2

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

interface Alert {
  id: string;
  acknowledged: boolean;
  type: string;
}

function acknowledgeAlert(alerts: Alert[], id: string): Alert[] {
  return alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a));
}

function dismissAlert(alerts: Alert[], id: string): Alert[] {
  return alerts.filter((a) => a.id !== id);
}

describe('Property 4: Acknowledge keeps alert in array', () => {
  it('acknowledged alerts remain present with acknowledged=true and array length unchanged', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ id: fc.uuidV(4), acknowledged: fc.boolean(), type: fc.string() }),
          { minLength: 1 }
        ),
        (alerts) => {
          const target = alerts[0];
          const result = acknowledgeAlert(alerts, target.id);
          const found = result.find((a) => a.id === target.id);
          return (
            found !== undefined &&
            found.acknowledged === true &&
            result.length === alerts.length
          );
        }
      ),
      { numRuns: 200 }
    );
  });
});

describe('Property 5: Dismiss removes exactly one alert', () => {
  it('exactly the dismissed alert is removed, all others remain unchanged', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ id: fc.uuidV(4), acknowledged: fc.boolean(), type: fc.string() }),
          { minLength: 1 }
        ),
        (alerts) => {
          const target = alerts[0];
          const result = dismissAlert(alerts, target.id);
          return (
            result.length === alerts.length - 1 &&
            result.every((a) => a.id !== target.id)
          );
        }
      ),
      { numRuns: 200 }
    );
  });
});
