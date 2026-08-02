import type {
  Flight,
  Baggage,
  Passenger,
  GateEvent,
  SecurityScreening,
  RetailTransaction,
  MaintenanceLog,
  IndexMaps,
} from '../types';

export function buildIndexMaps(
  flights: Flight[],
  baggage: Baggage[],
  passengers: Passenger[],
  gateEvents: GateEvent[],
  security: SecurityScreening[],
  retail: RetailTransaction[],
  maintenance: MaintenanceLog[]
): IndexMaps {
  const flightPassengers = new Map<string, Passenger[]>();
  const flightBaggage = new Map<string, Baggage[]>();
  const flightGateEvents = new Map<string, GateEvent[]>();
  const passengerSecurity = new Map<string, SecurityScreening[]>();
  const passengerRetail = new Map<string, RetailTransaction[]>();
  const aircraftMaintenance = new Map<string, MaintenanceLog[]>();
  const gateActiveFlights = new Map<string, Flight[]>();

  // Build flightPassengers
  for (const p of passengers) {
    if (!p.flight_id) continue;
    const arr = flightPassengers.get(p.flight_id) ?? [];
    arr.push(p);
    flightPassengers.set(p.flight_id, arr);
  }

  // Build flightBaggage
  for (const b of baggage) {
    if (!b.flight_id) continue;
    const arr = flightBaggage.get(b.flight_id) ?? [];
    arr.push(b);
    flightBaggage.set(b.flight_id, arr);
  }

  // Build flightGateEvents
  for (const e of gateEvents) {
    if (!e.flight_id) continue;
    const arr = flightGateEvents.get(e.flight_id) ?? [];
    arr.push(e);
    flightGateEvents.set(e.flight_id, arr);
  }

  // Build passengerSecurity
  for (const s of security) {
    if (!s.passenger_id) continue;
    const arr = passengerSecurity.get(s.passenger_id) ?? [];
    arr.push(s);
    passengerSecurity.set(s.passenger_id, arr);
  }

  // Build passengerRetail
  for (const r of retail) {
    if (!r.passenger_id) continue;
    const arr = passengerRetail.get(r.passenger_id) ?? [];
    arr.push(r);
    passengerRetail.set(r.passenger_id, arr);
  }

  // Build aircraftMaintenance
  for (const m of maintenance) {
    if (!m.aircraft_id) continue;
    const arr = aircraftMaintenance.get(m.aircraft_id) ?? [];
    arr.push(m);
    aircraftMaintenance.set(m.aircraft_id, arr);
  }

  // Build gateActiveFlights (non-departed, non-cancelled, non-landed)
  const TERMINAL_STATUSES = new Set(['Departed', 'Cancelled', 'Landed']);
  for (const f of flights) {
    if (!f.gate || TERMINAL_STATUSES.has(f.status)) continue;
    const arr = gateActiveFlights.get(f.gate) ?? [];
    arr.push(f);
    gateActiveFlights.set(f.gate, arr);
  }

  return {
    flightPassengers,
    flightBaggage,
    flightGateEvents,
    passengerSecurity,
    passengerRetail,
    aircraftMaintenance,
    gateActiveFlights,
  };
}
