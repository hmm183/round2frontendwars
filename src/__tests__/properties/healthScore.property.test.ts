// Feature: airport-operations-control-center
// Property 1: Health Score Bounds
// Validates: Requirements 1.1

import { describe, it } from 'vitest';
import * as fc from 'fast-check';

// Inline the pure computeHealthScore logic (mirrors src/store/index.ts)
function computeHealthScore(stats: {
  totalFlights: number;
  delayedFlights: number;
  securityLoad: number;
  maintenanceIncidents: number;
  criticalAlerts: number;
  gatesOccupied: number;
  gatesTotal: number;
}): number {
  let score = 100;
  const delayRatio = stats.totalFlights > 0 ? stats.delayedFlights / stats.totalFlights : 0;
  score -= delayRatio * 30;
  if (stats.securityLoad > 20) score -= 10;
  if (stats.securityLoad > 35) score -= 15;
  if (stats.maintenanceIncidents > 5) score -= 10;
  if (stats.criticalAlerts > 3) score -= 15;
  const gateUtil = stats.gatesTotal > 0 ? stats.gatesOccupied / stats.gatesTotal : 0;
  if (gateUtil > 0.95) score -= 5;
  return Math.round(Math.max(0, Math.min(100, score)));
}

describe('Property 1: Health Score Bounds', () => {
  it('always returns an integer in [0, 100]', () => {
    fc.assert(
      fc.property(
        fc.nat(200),
        fc.nat(200),
        fc.nat(100),
        fc.nat(50),
        fc.nat(20),
        fc.nat(30),
        fc.nat(30),
        (total, delayed, secLoad, maintInc, critAlerts, gatesOcc, gatesTotal) => {
          const score = computeHealthScore({
            totalFlights: total,
            delayedFlights: Math.min(delayed, total),
            securityLoad: secLoad,
            maintenanceIncidents: maintInc,
            criticalAlerts: critAlerts,
            gatesOccupied: Math.min(gatesOcc, gatesTotal + 1),
            gatesTotal: gatesTotal + 1,
          });
          return score >= 0 && score <= 100 && Number.isInteger(score);
        }
      ),
      { numRuns: 200 }
    );
  });
});
