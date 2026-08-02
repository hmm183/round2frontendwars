// ============================================================
// Core Data Types — Airport Operations Control Center
// ============================================================

export interface Flight {
  flight_id: string;
  airline: string;
  origin: string;
  destination: string;
  scheduled_departure: string;
  actual_departure: string;
  scheduled_arrival: string;
  actual_arrival: string;
  status: FlightStatus;
  gate: string;
  aircraft_type: string;
  passengers_count: number;
  delay_minutes: number;
}

export type FlightStatus =
  | 'Scheduled'
  | 'Boarding'
  | 'Gate Closing'
  | 'Departed'
  | 'Landed'
  | 'Cancelled'
  | 'Delayed'
  | 'Taxiing';

export interface GateEvent {
  event_id: string;
  gate: string;
  flight_id: string;
  event_type: GateEventType;
  event_time: string;
  duration_minutes: number;
  staff_id: string;
}

export type GateEventType =
  | 'Arrival'
  | 'Departure'
  | 'Cleaning'
  | 'Maintenance'
  | 'Boarding'
  | 'Pushback';

export interface Baggage {
  bag_id: string;
  flight_id: string;
  passenger_id: string;
  status: BaggageStatus;
  weight_kg: number;
  tag_scanned: string;
  carousel: string;
}

export type BaggageStatus =
  | 'Loaded'
  | 'Scanning'
  | 'Delayed'
  | 'Transferred'
  | 'Lost'
  | 'In Transit'
  | 'Delivered';

export interface Passenger {
  passenger_id: string;
  flight_id: string;
  name: string;
  seat: string;
  boarding_group: number | string;
  check_in_time: string;
  boarding_time: string;
  special_assistance: string | boolean;
}

export interface SecurityScreening {
  screening_id: string;
  passenger_id: string;
  checkpoint: string;
  screening_time: string;
  wait_minutes: number;
  result: ScreeningResult;
  agent_id: string;
}

export type ScreeningResult = 'Clear' | 'Flagged' | 'Secondary' | 'Resolved';

export interface MaintenanceLog {
  log_id: string;
  aircraft_id: string;
  issue_type: string;
  reported_time: string;
  resolved_time: string;
  technician_id: string;
  priority: Priority;
  status: MaintenanceStatus;
}

export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';
export type MaintenanceStatus = 'Open' | 'In Progress' | 'Resolved' | 'Deferred';

export interface StaffShift {
  shift_id: string;
  staff_id: string;
  role: string;
  shift_start: string;
  shift_end: string;
  area: string;
  hours_worked: number;
}

export interface RetailTransaction {
  transaction_id: string;
  passenger_id: string;
  store_id: string;
  store_type: string;
  amount: number;
  transaction_time: string;
  terminal: string;
}

// ============================================================
// Derived / Computed Types
// ============================================================

export interface AirportStats {
  totalFlights: number;
  activeFlights: number;
  delayedFlights: number;
  boardingFlights: number;
  departedFlights: number;
  cancelledFlights: number;
  totalPassengers: number;
  boardedPassengers: number;
  gatesOccupied: number;
  gatesTotal: number;
  securityLoad: number; // avg wait minutes
  staffOnDuty: number;
  maintenanceIncidents: number;
  criticalAlerts: number;
  healthScore: number; // 0–100
}

export interface GateStatus {
  gate: string;
  status: 'Occupied' | 'Available' | 'Cleaning' | 'Maintenance' | 'Boarding';
  flight?: Flight;
  nextFlight?: Flight;
  turnaroundMinutes?: number;
}

export interface Alert {
  id: string;
  type: 'critical' | 'warning' | 'info' | 'success';
  title: string;
  message: string;
  timestamp: Date;
  category: 'flight' | 'security' | 'baggage' | 'maintenance' | 'staff' | 'gate' | 'system';
  flightId?: string;
  acknowledged: boolean;
}

export interface SimulationState {
  tick: number;
  simulatedTime: Date;
  isRunning: boolean;
  speed: 1 | 2 | 5 | 10;
}

export type NavSection =
  | 'dashboard'
  | 'flights'
  | 'gates'
  | 'passengers'
  | 'baggage'
  | 'security'
  | 'maintenance'
  | 'staff'
  | 'analytics'
  | 'command';

// ============================================================
// Cross-Dataset Index Maps (built once after CSV load)
// ============================================================

export interface IndexMaps {
  /** All passengers on a given flight_id */
  flightPassengers: Map<string, Passenger[]>;
  /** All baggage items on a given flight_id */
  flightBaggage: Map<string, Baggage[]>;
  /** All gate events for a given flight_id */
  flightGateEvents: Map<string, GateEvent[]>;
  /** Security screening records keyed by passenger_id */
  passengerSecurity: Map<string, SecurityScreening[]>;
  /** Retail transactions keyed by passenger_id */
  passengerRetail: Map<string, RetailTransaction[]>;
  /** Maintenance logs keyed by aircraft_id */
  aircraftMaintenance: Map<string, MaintenanceLog[]>;
  /** Non-departed, non-cancelled flights keyed by gate */
  gateActiveFlights: Map<string, Flight[]>;
}

export interface DataStore {
  flights: Flight[];
  gateEvents: GateEvent[];
  baggage: Baggage[];
  passengers: Passenger[];
  security: SecurityScreening[];
  maintenance: MaintenanceLog[];
  staffShifts: StaffShift[];
  retail: RetailTransaction[];
  isLoaded: boolean;
  error: string | null;
  // securityWaitOverlay and indexMaps removed — stored in module-level refs
}
